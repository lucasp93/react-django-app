import { act, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import Login from './Login';
import type { AuthContextValue } from '../interfaces/Interfaces';

async function renderLogin(auth: Partial<AuthContextValue> = {}, state?: object) {
    const view = renderApp(<Login />, { route: { pathname: '/login', state }, path: '/login', auth });
    await act(async () => {}); // The field that gets the focus updates once more.
    return view;
}

async function logIn(user: UserEvent) {
    await user.type(screen.getByRole('textbox', { name: 'Username or email' }), 'member');
    await user.type(screen.getByLabelText(/^Password/), 'secret');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
}

it('shows the form', async () => {
    await renderLogin();
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Username or email' })).toHaveFocus();
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('type', 'password');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('logs in with what was typed', async () => {
    const { user, auth } = await renderLogin();
    await logIn(user);
    expect(auth.login).toHaveBeenCalledWith('member', 'secret');
});

it('is not sent empty', async () => {
    const { user, auth } = await renderLogin();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(auth.login).not.toHaveBeenCalled();
});

it.each([
    [new Error('Invalid username/email or password.'), 'Invalid username/email or password.'],
    ['not an Error', 'Could not log in.'],
])('shows the error (%#)', async (error, message) => {
    const { user } = await renderLogin({ login: jest.fn().mockRejectedValue(error) });
    await logIn(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
});

it('cannot be sent twice', async () => {
    let finish!: () => void;
    const login = () => new Promise<void>((resolve) => (finish = resolve));
    const { user } = await renderLogin({ login });
    await logIn(user);
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
    await act(async () => finish());
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
});

it.each([
    [undefined, '/'],
    [{ from: '/favorites' }, '/favorites'],
])('sends users who are logged in on their way (%#)', async (state, destination) => {
    const { location } = await renderLogin({ user: MEMBER }, state);
    expect(location.path).toBe(destination);
});

it('does not redirect while the session loads', async () => {
    const { location } = await renderLogin({ user: MEMBER, loading: true });
    expect(location.path).toBe('/login');
});

it('welcomes a new account', async () => {
    await renderLogin({}, { registered: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Account created. You can log in now.');
});

it('links to sign up, keeping the destination', async () => {
    const { user, location } = await renderLogin({}, { from: '/favorites' });
    await user.click(screen.getByRole('link', { name: 'Sign up' }));
    expect(location.path).toBe('/register');
    expect(location.state).toEqual({ from: '/favorites' });
});

it('can show what was typed after a mistake', async () => {
    const login = jest.fn().mockRejectedValue(new Error('Invalid username/email or password.'));
    const { user } = await renderLogin({ login });
    await logIn(user);
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    const password = screen.getByLabelText(/^Password/);
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('secret');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    expect(login).toHaveBeenCalledTimes(1);
});

it('logs in with the password visible', async () => {
    const { user, auth } = await renderLogin();
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    await logIn(user);
    expect(auth.login).toHaveBeenCalledWith('member', 'secret');
});

it('explains a lockout', async () => {
    const message = 'Too many failed attempts. Try again in 15 minutes.';
    const { user } = await renderLogin({ login: jest.fn().mockRejectedValue(new Error(message)) });
    await logIn(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
});

it.each(['No account exists with this email.', 'No account exists with this username.', 'Incorrect password.'])(
    'shows "%s" in an error alert',
    async (message) => {
        const { user } = await renderLogin({ login: jest.fn().mockRejectedValue(new Error(message)) });
        await logIn(user);
        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent(message);
        expect(alert).toHaveClass('MuiAlert-colorError');
    },
);

it('links to reset the password', async () => {
    const { user, location } = await renderLogin();
    await user.click(screen.getByRole('link', { name: 'Forgot or change your password?' }));
    expect(location.path).toBe('/reset-password');
});

it('confirms a changed password', async () => {
    await renderLogin({}, { passwordChanged: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Password changed. Log in with the new one.');
});

it('replaces that confirmation with the error', async () => {
    const login = jest.fn().mockRejectedValue(new Error('Incorrect password.'));
    const { user } = await renderLogin({ login }, { passwordChanged: true });
    await logIn(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Incorrect password\.$/);
});

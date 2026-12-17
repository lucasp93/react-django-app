import { act, screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import Register from './Register';
import type { AuthContextValue } from '../interfaces/Interfaces';

const URL = 'POST /api/auth/register/';

async function renderRegister(auth: Partial<AuthContextValue> = {}, state?: object) {
    const view = renderApp(<Register />, { route: { pathname: '/register', state }, path: '/register', auth });
    await act(async () => {}); // The field that gets the focus updates once more.
    return view;
}

async function signUp(user: UserEvent, confirmation = 'a-long-secret') {
    await user.type(screen.getByRole('textbox', { name: 'Username' }), 'newbie');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'newbie@example.com');
    await user.type(screen.getByLabelText(/^Password/), 'a-long-secret');
    await user.type(screen.getByLabelText(/^Confirm password/), confirmation);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
}

it('shows the form', async () => {
    await renderRegister();
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Username' })).toHaveFocus();
    for (const label of [/^Username/, /^Email/, /^Password/, /^Confirm password/]) {
        expect(screen.getByLabelText(label)).toBeRequired();
    }
});

it('is not sent empty', async () => {
    const { user } = await renderRegister();
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(requests()).toHaveLength(0);
});

it('checks that the passwords match', async () => {
    const { user } = await renderRegister();
    await signUp(user, 'different');
    expect(screen.getByText('Passwords do not match.')).toBeVisible();
    expect(screen.getByLabelText(/^Confirm password/)).toHaveAttribute('aria-invalid', 'true');
    expect(requests()).toHaveLength(0);
});

it('creates the account, without the confirmation', async () => {
    mockApi({ [URL]: reply(201, {}) });
    const { user, location } = await renderRegister();
    await signUp(user);
    await waitFor(() => expect(location.path).toBe('/login'));
    expect(location.state).toEqual({ registered: true, from: '/' });
    expect(lastRequest('POST').body).toEqual({ username: 'newbie', email: 'newbie@example.com', password: 'a-long-secret' });
});

it('keeps the destination for after the login', async () => {
    mockApi({ [URL]: reply(201, {}) });
    const { user, location } = await renderRegister({}, { from: '/favorites' });
    await signUp(user);
    await waitFor(() => expect(location.path).toBe('/login'));
    expect(location.state).toEqual({ registered: true, from: '/favorites' });
});

it.each([
    ['username', /^Username/],
    ['email', /^Email/],
    ['password', /^Password/],
])('shows the API error of the %s in its field', async (field, label) => {
    mockApi({ [URL]: reply(400, { [field]: ['First.', 'Second.'] }) });
    const { user } = await renderRegister();
    await signUp(user);
    expect(await screen.findByText('First. Second.')).toBeVisible();
    expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
});

it.each([
    ['a response that is not JSON', replyText(500), 'Could not create the account.'],
    ['a network error', networkError, 'Could not reach the server. Please try again.'],
])('explains %s', async (_, response, message) => {
    mockApi({ [URL]: response });
    const { user } = await renderRegister();
    await signUp(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
});

it('cannot be sent twice', async () => {
    const created = deferred();
    mockApi({ [URL]: created.handler });
    const { user, location } = await renderRegister();
    await signUp(user);
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeDisabled();
    created.resolve({});
    await waitFor(() => expect(location.path).toBe('/login'));
});

it('sends users who are logged in home', async () => {
    const { location } = await renderRegister({ user: MEMBER });
    expect(location.path).toBe('/');
});

it('links to log in, keeping the destination', async () => {
    const { user, location } = await renderRegister({}, { from: '/favorites' });
    await user.click(screen.getByRole('link', { name: 'Log in' }));
    expect(location.path).toBe('/login');
    expect(location.state).toEqual({ from: '/favorites' });
});

it.each([
    ['a detail', { detail: 'Service unavailable.' }, 'Service unavailable.'],
    ['an error of the whole form', { non_field_errors: ['Not allowed.'] }, 'Not allowed.'],
    ['an unknown field', { captcha: ['Wrong.'] }, 'Captcha: Wrong.'],
    ['an empty object', {}, 'Could not create the account.'],
    ['null', null, 'Could not create the account.'],
    ['a list', ['Broken'], '0: Broken'],
])('shows %s above the form', async (_, body, message) => {
    mockApi({ [URL]: reply(503, body) });
    const { user } = await renderRegister();
    await signUp(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
});

it('shows errors of fields and of the form together', async () => {
    mockApi({ [URL]: reply(400, { username: ['Taken.'], detail: 'Try later.' }) });
    const { user } = await renderRegister();
    await signUp(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Try later\.$/);
    expect(screen.getByText('Taken.')).toBeVisible();
});

it('has no alert when every error has its field', async () => {
    mockApi({ [URL]: reply(400, { username: ['Taken.'] }) });
    const { user } = await renderRegister();
    await signUp(user);
    await screen.findByText('Taken.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('accepts a field error that is not a list', async () => {
    mockApi({ [URL]: reply(400, { username: 'Taken.' }) });
    const { user } = await renderRegister();
    await signUp(user);
    expect(await screen.findByText('Taken.')).toBeVisible();
});

it('shows each password separately', async () => {
    const { user } = await renderRegister();
    const password = screen.getByLabelText(/^Password/);
    const confirmation = screen.getByLabelText(/^Confirm password/);
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmation).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show confirm password' }));
    expect(confirmation).toHaveAttribute('type', 'text');
    expect(requests()).toHaveLength(0);
});

it('signs up with the passwords visible', async () => {
    mockApi({ [URL]: reply(201, {}) });
    const { user, location } = await renderRegister();
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    await user.click(screen.getByRole('button', { name: 'Show confirm password' }));
    await signUp(user);
    await waitFor(() => expect(location.path).toBe('/login'));
    expect(lastRequest('POST').body).toMatchObject({ password: 'a-long-secret' });
});

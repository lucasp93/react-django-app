import { act, screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import ResetConfirmPassword from './ResetConfirmPassword';
import type { AuthContextValue } from '../interfaces/Interfaces';

const URL = 'POST /api/auth/password-reset/confirm/';
const PATH = '/reset-password/confirm';
const NEW_PASSWORD = 'brand-new-passphrase-42';

async function renderPage(hash = '#uid=MQ&token=abc-123', auth: Partial<AuthContextValue> = {}) {
    const view = renderApp(<ResetConfirmPassword />, { route: { pathname: PATH, hash }, path: PATH, auth });
    await act(async () => {}); // The field that gets the focus updates once more.
    return view;
}

const newPassword = () => screen.getByLabelText(/^New password/);
const confirmation = () => screen.getByLabelText(/^Confirm new password/);

async function change(user: UserEvent, password = NEW_PASSWORD, repeated = password) {
    await user.type(newPassword(), password);
    await user.type(confirmation(), repeated);
    await user.click(screen.getByRole('button', { name: 'Change password' }));
}

it('asks for the new password twice', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    expect(newPassword()).toHaveFocus();
    for (const field of [newPassword(), confirmation()]) {
        expect(field).toBeRequired();
        expect(field).toHaveAttribute('type', 'password');
        expect(field).toHaveAttribute('autocomplete', 'new-password');
    }
});

it.each([
    ['Show new password', newPassword],
    ['Show confirm new password', confirmation],
])('"%s" shows that field', async (name, field) => {
    const { user } = await renderPage();
    await user.click(screen.getByRole('button', { name }));
    expect(field()).toHaveAttribute('type', 'text');
    expect(requests()).toHaveLength(0);
});

it('is not sent empty', async () => {
    const { user } = await renderPage();
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(requests()).toHaveLength(0);
});

it('checks that the passwords match', async () => {
    const { user } = await renderPage();
    await change(user, NEW_PASSWORD, 'different');
    expect(screen.getByText('Passwords do not match.')).toBeVisible();
    expect(confirmation()).toHaveAttribute('aria-invalid', 'true');
    expect(requests()).toHaveLength(0);
});

it('saves the password and goes to log in', async () => {
    mockApi({ [URL]: reply(204) });
    const { user, location } = await renderPage();
    await change(user);
    await waitFor(() => expect(location.path).toBe('/login'));
    expect(location.state).toEqual({ passwordChanged: true });
    expect(lastRequest('POST').body).toEqual({ uid: 'MQ', token: 'abc-123', password: NEW_PASSWORD });
});

it('closes the session of this browser', async () => {
    mockApi({ [URL]: reply(204) });
    const { user, auth, location } = await renderPage(undefined, { user: MEMBER });
    await change(user);
    await waitFor(() => expect(location.path).toBe('/login'));
    expect(auth.logout).toHaveBeenCalledTimes(1);
});

it('sends no session, so an expired one does not get in the way', async () => {
    setToken('stale');
    mockApi({ [URL]: reply(204) });
    const { user, location } = await renderPage();
    await change(user);
    await waitFor(() => expect(location.path).toBe('/login'));
    expect(lastRequest('POST').headers.has('Authorization')).toBe(false);
});

it('cannot be sent twice', async () => {
    const answer = deferred();
    mockApi({ [URL]: answer.handler });
    const { user, location } = await renderPage();
    await change(user);
    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled();
    answer.resolve({});
    await waitFor(() => expect(location.path).toBe('/login'));
});

it('shows why a password is refused, in its field', async () => {
    mockApi({ [URL]: reply(400, { password: ['Too short.', 'Too common.'] }) });
    const { user, auth, location } = await renderPage();
    await change(user);
    expect(await screen.findByText('Too short. Too common.')).toBeVisible();
    expect(newPassword()).toHaveAttribute('aria-invalid', 'true');
    expect(auth.logout).not.toHaveBeenCalled();
    expect(location.path).toBe(PATH);
});

it.each([
    ['an invalid link', reply(400, { detail: 'This link is not valid or has expired.' }), 'This link is not valid or has expired.'],
    ['a response that is not JSON', replyText(500), 'Could not change the password. Please try again.'],
    ['a network error', networkError, 'Could not reach the server. Please try again.'],
])('explains %s and offers a new link', async (_, response, message) => {
    mockApi({ [URL]: response });
    const { user, auth, location } = await renderPage();
    await change(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveClass('MuiAlert-colorError');
    expect(auth.logout).not.toHaveBeenCalled();
    await user.click(screen.getByRole('link', { name: 'Ask for a new link' }));
    expect(location.path).toBe('/reset-password');
});

it.each(['', '#', '#uid=MQ', '#token=abc'])('explains an incomplete link ("%s")', async (hash) => {
    const { user, location } = await renderPage(hash);
    expect(screen.getByRole('alert')).toHaveTextContent('This link is not complete.');
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Ask for a new link' }));
    expect(location.path).toBe('/reset-password');
});

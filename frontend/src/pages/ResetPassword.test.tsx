import { act, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { ADMIN, MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import ResetPassword from './ResetPassword';
import type { AuthContextValue } from '../interfaces/Interfaces';

const URL = 'POST /api/auth/password-reset/';
const SENT = 'We sent you an email with a link to change your password. It works for 60 minutes.';

async function renderPage(auth: Partial<AuthContextValue> = {}) {
    const view = renderApp(<ResetPassword />, { route: '/reset-password', path: '/reset-password', auth });
    await act(async () => {}); // The field that gets the focus updates once more.
    return view;
}

const send = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Send link' }));

async function askFor(user: UserEvent, email = 'ann@example.com') {
    await user.type(screen.getByRole('textbox', { name: 'Email' }), email);
    await send(user);
}

it('asks for the email', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { name: 'Reset password' })).toBeVisible();
    const email = screen.getByRole('textbox', { name: 'Email' });
    expect(email).toHaveValue('');
    expect(email).toHaveFocus();
    expect(email).toBeRequired();
    expect(email).toHaveAttribute('type', 'email');
});

it.each(['', 'not-an-email'])('is not sent with "%s"', async (value) => {
    const { user } = await renderPage();
    if (value) await user.type(screen.getByRole('textbox', { name: 'Email' }), value);
    await send(user);
    expect(requests()).toHaveLength(0);
});

it('sends the email and confirms it', async () => {
    mockApi({ [URL]: { detail: SENT } });
    const { user } = await renderPage();
    await askFor(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(SENT);
    expect(alert).toHaveClass('MuiAlert-colorSuccess');
    expect(screen.getByText(/spam folder/)).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    const request = lastRequest('POST');
    expect(request.body).toEqual({ email: 'ann@example.com' });
    expect(request.headers.get('Content-Type')).toBe('application/json');
});

it('confirms without a body too', async () => {
    mockApi({ [URL]: reply(204) });
    const { user } = await renderPage();
    await askFor(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('We sent you an email with a link');
});

it('sends no session, so an expired one does not get in the way', async () => {
    setToken('stale');
    mockApi({ [URL]: { detail: SENT } });
    const { user } = await renderPage();
    await askFor(user);
    await screen.findByRole('alert');
    expect(lastRequest('POST').headers.has('Authorization')).toBe(false);
});

it('can send another', async () => {
    mockApi({ [URL]: { detail: SENT } });
    const { user } = await renderPage({ user: MEMBER });
    await send(user);
    await user.click(await screen.findByRole('button', { name: 'Send another email' }));
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Send link' })).toBeEnabled();
    expect(requests('POST')).toHaveLength(1);
});

it('cannot be sent twice', async () => {
    const answer = deferred();
    mockApi({ [URL]: answer.handler });
    const { user } = await renderPage();
    await askFor(user);
    expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();
    answer.resolve({ detail: SENT });
    expect(await screen.findByText(SENT)).toBeVisible();
});

it.each([
    ['an unknown email', reply(400, { detail: 'No account exists with this email.' }), 'No account exists with this email.'],
    ['an invalid email', reply(400, { email: ['Enter a valid email address.'] }), 'Email: Enter a valid email address.'],
    ['the limit', reply(429, { detail: 'Too many requests. Try again in 60 minutes.' }), 'Too many requests. Try again in 60 minutes.'],
    ['a failed delivery', reply(502, { detail: 'The email could not be sent.' }), 'The email could not be sent.'],
    ['a response that is not JSON', replyText(500), 'Could not send the email. Please try again.'],
    ['a network error', networkError, 'Could not reach the server. Please try again.'],
])('shows %s in an error alert', async (_, response, message) => {
    mockApi({ [URL]: response });
    const { user } = await renderPage();
    await askFor(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveClass('MuiAlert-colorError');
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('ann@example.com');
    expect(screen.getByRole('button', { name: 'Send link' })).toBeEnabled();
});

describe('with a session', () => {
    it.each([MEMBER, ADMIN])('fills in the email of a $role', async (user) => {
        await renderPage({ user });
        expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue(user.email);
        expect(screen.queryByRole('link', { name: 'Back to log in' })).not.toBeInTheDocument();
    });

    it('waits for the account', async () => {
        await renderPage({ loading: true });
        expect(screen.getByRole('progressbar')).toBeVisible();
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });
});

it('goes back to log in', async () => {
    const { user, location } = await renderPage();
    await user.click(screen.getByRole('link', { name: 'Back to log in' }));
    expect(location.path).toBe('/login');
});

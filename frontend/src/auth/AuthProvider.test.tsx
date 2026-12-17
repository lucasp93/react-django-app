import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { ADMIN, EDITOR, MEMBER } from '../../test/fixtures';
import AuthProvider from './AuthProvider';
import { useAuth } from './AuthContext';
import { clearToken, getToken, setToken } from './api';
import { IDLE_TIMEOUT_MS, SESSION_EXPIRED_EVENT, SESSION_IDLE_EVENT, TOKEN_KEY } from '../constants/app.constant';

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;
const renderAuth = () => renderHook(() => useAuth(), { wrapper });

async function renderLoggedIn(user = MEMBER) {
    setToken('abc');
    mockApi({ 'GET /api/users/me/': user });
    const view = renderAuth();
    await waitFor(() => expect(view.result.current.user).toEqual(user));
    return view;
}

describe('when the app starts', () => {
    it('is logged out without a token, and asks nothing', () => {
        const { result } = renderAuth();
        expect(result.current.user).toBeNull();
        expect(result.current.loading).toBe(false);
        expect(requests()).toHaveLength(0);
    });

    it('is loading while the stored token is checked', async () => {
        setToken('abc');
        const me = deferred();
        mockApi({ 'GET /api/users/me/': me.handler });
        const { result } = renderAuth();
        expect(result.current.loading).toBe(true);
        await act(async () => me.resolve(MEMBER));
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.user).toEqual(MEMBER);
        expect(lastRequest('GET').headers.get('Authorization')).toBe('Token abc');
    });

    it('forgets a rejected token', async () => {
        setToken('abc');
        mockApi({ 'GET /api/users/me/': reply(401) });
        const { result } = renderAuth();
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
    });

    it.each([
        ['a server error', reply(500, { detail: 'Error' })],
        ['a network error', networkError],
    ])('stops loading, and keeps the token, after %s', async (_, response) => {
        setToken('abc');
        mockApi({ 'GET /api/users/me/': response });
        const { result } = renderAuth();
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.user).toBeNull();
        expect(getToken()).toBe('abc');
    });
});

it('does not restore a session that was closed meanwhile', async () => {
    setToken('abc');
    const me = deferred();
    mockApi({ 'GET /api/users/me/': me.handler, 'POST /api/auth/logout/': reply(204) });
    const { result } = renderAuth();
    await act(() => result.current.logout());
    await act(async () => me.resolve(MEMBER));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
});

describe('isAdmin', () => {
    it.each([[ADMIN, true], [EDITOR, false], [MEMBER, false]])('follows the role (%#)', async (user, expected) => {
        const { result } = await renderLoggedIn(user);
        expect(result.current.isAdmin).toBe(expected);
    });

    it('is false when logged out', () => {
        expect(renderAuth().result.current.isAdmin).toBe(false);
    });
});

describe('login', () => {
    it('sends the credentials and starts the session', async () => {
        mockApi({ 'POST /api/auth/login/': { token: 'new', user: MEMBER } });
        const { result } = renderAuth();
        await act(() => result.current.login('member', 'secret'));

        const request = lastRequest('POST');
        expect(request.body).toEqual({ identifier: 'member', password: 'secret' });
        expect(request.headers.get('Content-Type')).toBe('application/json');
        expect(getToken()).toBe('new');
        expect(result.current.user).toEqual(MEMBER);
    });

    it.each([
        ['the API message', reply(400, { non_field_errors: ['Invalid login.'] }), 'Invalid login.'],
        ['the lockout', reply(429, { detail: 'Too many failed attempts. Try again in 15 minutes.' }), 'Too many failed attempts. Try again in 15 minutes.'],
        ['a generic message', replyText(500), 'Something went wrong. Please try again.'],
        ['the network error', networkError, 'Failed to fetch'],
    ])('fails with %s', async (_, response, message) => {
        mockApi({ 'POST /api/auth/login/': response });
        const { result } = renderAuth();
        await expect(result.current.login('member', 'wrong')).rejects.toThrow(message);
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
    });
});

describe('logout', () => {
    it('ends the session on the server and here', async () => {
        const { result } = await renderLoggedIn();
        mockApi({ 'POST /api/auth/logout/': reply(204) });
        await act(() => result.current.logout());
        expect(lastRequest('POST').headers.get('Authorization')).toBe('Token abc');
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
    });

    it('logs out here even when the server cannot be reached', async () => {
        const { result } = await renderLoggedIn();
        mockApi({ 'POST /api/auth/logout/': networkError });
        await act(() => result.current.logout());
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
    });
});

describe('logout on a slow or closed session', () => {
    it('does not wait for the server', async () => {
        const { result } = await renderLoggedIn();
        const answer = deferred();
        mockApi({ 'POST /api/auth/logout/': answer.handler });
        let done!: Promise<void>;
        act(() => {
            done = result.current.logout();
        });
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
        answer.resolve({});
        await act(() => done);
    });

    it('asks the server nothing without a session', async () => {
        const { result } = renderAuth();
        await act(() => result.current.logout());
        expect(requests()).toHaveLength(0);
    });
});

describe('refreshUser', () => {
    it('loads the new data', async () => {
        const { result } = await renderLoggedIn();
        mockApi({ 'GET /api/users/me/': { ...MEMBER, phone: '999' } });
        await act(() => result.current.refreshUser());
        expect(result.current.user?.phone).toBe('999');
    });

    it.each([
        ['a server error', reply(500, { detail: 'Error' })],
        ['a network error', networkError],
    ])('keeps the current data after %s', async (_, response) => {
        const { result } = await renderLoggedIn();
        mockApi({ 'GET /api/users/me/': response });
        await act(() => result.current.refreshUser());
        expect(result.current.user).toEqual(MEMBER);
    });
});

it('logs out when the session expires', async () => {
    const { result } = await renderLoggedIn();
    act(() => {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });
    expect(result.current.user).toBeNull();
});

it('stops listening when unmounted', () => {
    const remove = jest.spyOn(window, 'removeEventListener');
    renderAuth().unmount();
    expect(remove).toHaveBeenCalledWith(SESSION_EXPIRED_EVENT, expect.any(Function));
});

describe('inactivity', () => {
    const longAgo = () => localStorage.setItem('auth_last_activity', String(Date.now() - IDLE_TIMEOUT_MS - 1000));
    const move = () =>
        act(() => {
            window.dispatchEvent(new Event('pointermove'));
        });

    it('closes the session here and on the server', async () => {
        const { result } = await renderLoggedIn();
        mockApi({ 'POST /api/auth/logout/': reply(204) });
        const closed = jest.fn();
        window.addEventListener(SESSION_IDLE_EVENT, closed, { once: true });
        longAgo();
        move();
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
        expect(closed).toHaveBeenCalledTimes(1);
        expect(lastRequest('POST').headers.get('Authorization')).toBe('Token abc');
    });

    it.each([
        ['the server cannot be reached', networkError],
        ['the server already closed it', reply(401)],
    ])('closes it when %s', async (_, response) => {
        const { result } = await renderLoggedIn();
        mockApi({ 'POST /api/auth/logout/': response });
        longAgo();
        move();
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
    });

    it('closes it by itself, without any action', async () => {
        jest.useFakeTimers();
        try {
            setToken('abc');
            mockApi({ 'GET /api/users/me/': MEMBER, 'POST /api/auth/logout/': reply(204) });
            const { result, unmount } = renderAuth();
            await act(() => jest.advanceTimersByTimeAsync(10));
            expect(result.current.user).toEqual(MEMBER);
            await act(() => jest.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS + 6_000));
            expect(result.current.user).toBeNull();
            unmount();
        } finally {
            jest.useRealTimers();
        }
    });

    it('does not restore a session that went idle with the app closed', () => {
        setToken('abc');
        longAgo();
        const { result } = renderAuth();
        expect(result.current.loading).toBe(false);
        expect(result.current.user).toBeNull();
        expect(getToken()).toBeNull();
        expect(requests()).toHaveLength(0);
    });

    it('does not take an old activity for the one of a new login', async () => {
        longAgo();
        mockApi({ 'POST /api/auth/login/': { token: 'new', user: MEMBER } });
        const { result } = renderAuth();
        await act(() => result.current.login('member', 'secret'));
        move();
        expect(result.current.user).toEqual(MEMBER);
        expect(getToken()).toBe('new');
    });

    it('tells the backend that the user is active', async () => {
        await renderLoggedIn();
        const later = Date.now() + 31_000;
        jest.spyOn(Date, 'now').mockReturnValue(later);
        move();
        await waitFor(() => expect(requests('GET', '/api/users/me/')).toHaveLength(2));
    });

    it('is not undone by a response that arrives afterwards', async () => {
        const { result } = await renderLoggedIn();
        const me = deferred();
        mockApi({ 'GET /api/users/me/': me.handler, 'POST /api/auth/logout/': reply(204) });
        const refreshed = result.current.refreshUser();
        longAgo();
        move();
        await act(async () => {
            me.resolve(MEMBER);
            await refreshed;
        });
        expect(result.current.user).toBeNull();
    });
});

describe('other tabs', () => {
    const storageChanged = (key: string | null) =>
        act(() => {
            window.dispatchEvent(new StorageEvent('storage', { key }));
        });

    it.each([TOKEN_KEY, null])('follows a logout (key %s)', async (key) => {
        const { result } = await renderLoggedIn();
        clearToken();
        storageChanged(key);
        expect(result.current.user).toBeNull();
    });

    it('follows a login as someone else', async () => {
        const { result } = await renderLoggedIn();
        setToken('admin-token');
        mockApi({ 'GET /api/users/me/': ADMIN });
        storageChanged(TOKEN_KEY);
        await waitFor(() => expect(result.current.user).toEqual(ADMIN));
    });

    it('ignores other keys', async () => {
        const { result } = await renderLoggedIn();
        storageChanged('cart');
        expect(result.current.user).toEqual(MEMBER);
        expect(requests()).toHaveLength(1);
    });
});

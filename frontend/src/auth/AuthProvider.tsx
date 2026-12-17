import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './AuthContext';
import { apiFetch, clearToken, errorMessage, getToken, setToken } from './api';
import { isIdle, markActive, watchActivity } from './inactivity';
import { User } from '../interfaces/Interfaces';
import { SESSION_EXPIRED_EVENT, SESSION_IDLE_EVENT, TOKEN_KEY } from '../constants/app.constant';

/**
 * Whether there is a session to restore, forgetting one that went idle with the app closed.
 * That cannot wait for an effect: the children's effects run first, and would send the old token.
 */
function hasOpenSession() {
    if (getToken() && isIdle()) clearToken();
    return Boolean(getToken());
}

function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(hasOpenSession);

    // Restore the session after a page reload.
    useEffect(() => {
        if (!getToken()) return;
        apiFetch('/api/users/me/')
            .then((res) => (res.ok ? res.json() : null))
            // Not if it was closed meanwhile, as when changing the password.
            .then((data) => setUser(getToken() ? data : null))
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        const onExpired = () => setUser(null);
        window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
    }, []);

    const refreshUser = useCallback(async () => {
        const token = getToken();
        const response = await apiFetch('/api/users/me/').catch(() => null);
        if (!response?.ok) return;
        const data = await response.json();
        // The session may have been closed or replaced meanwhile.
        if (token === getToken()) setUser(data);
    }, []);

    const logout = useCallback(async () => {
        const token = getToken();
        // Closed here right away, without waiting for the server.
        clearToken();
        setUser(null);
        if (!token) return;
        await fetch('/api/auth/logout/', { method: 'POST', headers: { Authorization: `Token ${token}` } })
            .catch(() => {}); // The server closes it by itself anyway.
    }, []);

    const loggedIn = user !== null;
    useEffect(() => {
        if (!loggedIn) return;
        const closeSession = () => {
            logout();
            window.dispatchEvent(new Event(SESSION_IDLE_EVENT));
        };
        const ping = () => {
            apiFetch('/api/users/me/').catch(() => {});
        };
        return watchActivity(closeSession, ping);
    }, [loggedIn, logout]);

    // Follow the logins and logouts of the other tabs.
    useEffect(() => {
        const onStorage = ({ key }: StorageEvent) => {
            if (key !== TOKEN_KEY && key !== null) return;
            if (getToken()) refreshUser();
            else setUser(null);
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [refreshUser]);

    const login = useCallback(async (identifier: string, password: string) => {
        const response = await fetch('/api/auth/login/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier, password }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(errorMessage(data));
        markActive();
        setToken(data.token);
        setUser(data.user);
    }, []);

    const value = useMemo(
        () => ({ user, loading, isAdmin: user?.role === 'admin', login, logout, refreshUser }),
        [user, loading, login, logout, refreshUser],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;

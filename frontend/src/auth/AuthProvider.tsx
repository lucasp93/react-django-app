import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { User } from '../interfaces/Interfaces';
import { AuthContext } from './AuthContext';
import { SESSION_EXPIRED_EVENT, apiFetch, clearToken, errorMessage, getToken, setToken } from './api';

function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(() => Boolean(getToken()));

    // Restore the session after a page reload.
    useEffect(() => {
        if (!getToken()) return;
        apiFetch('/api/users/me/')
            .then((res) => (res.ok ? res.json() : null))
            .then(setUser)
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        const onExpired = () => setUser(null);
        window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
    }, []);

    const login = useCallback(async (identifier: string, password: string) => {
        const response = await fetch('/api/auth/login/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier, password }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(errorMessage(data));
        setToken(data.token);
        setUser(data.user);
    }, []);

    const logout = useCallback(async () => {
        try {
            await apiFetch('/api/auth/logout/', { method: 'POST' });
        } finally {
            clearToken();
            setUser(null);
        }
    }, []);

    const refreshUser = useCallback(async () => {
        const response = await apiFetch('/api/users/me/').catch(() => null);
        if (response?.ok) setUser(await response.json());
    }, []);

    const value = useMemo(
        () => ({ user, loading, isAdmin: user?.role === 'admin', login, logout, refreshUser }),
        [user, loading, login, logout, refreshUser],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;

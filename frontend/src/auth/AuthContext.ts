import { createContext, useContext } from 'react';
import { User } from '../interfaces/Interfaces';

export interface AuthContextValue {
    user: User | null;
    /** True while a stored token is being checked against the backend. */
    loading: boolean;
    isAdmin: boolean;
    login: (identifier: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    /** Reloads the user's data after something else changed it. */
    refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
    const value = useContext(AuthContext);
    if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
    return value;
}

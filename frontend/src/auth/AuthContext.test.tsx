import { render, renderHook, screen } from '@testing-library/react';
import { AuthContext, useAuth } from './AuthContext';
import type { AuthContextValue } from '../interfaces/Interfaces';

it('gives the value of the provider', () => {
    function Username() {
        return <p>{useAuth().user?.username}</p>;
    }
    const value = { user: { username: 'ann', role: 'user', email: 'ann@example.com' } } as AuthContextValue;
    render(<AuthContext.Provider value={value}><Username /></AuthContext.Provider>);
    expect(screen.getByText('ann')).toBeVisible();
});

it('cannot be used outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside <AuthProvider>');
});

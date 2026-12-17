import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { ADMIN, EDITOR, MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import RequireAdmin from './RequireAdmin';
import type { AuthContextValue } from '../interfaces/Interfaces';

function renderGuard(auth: Partial<AuthContextValue>) {
    return renderApp(
        <Routes>
            <Route element={<RequireAdmin />}>
                <Route path="/admin/users" element={<p>Admin page</p>} />
            </Route>
            <Route path="/login" element={<p>Login page</p>} />
        </Routes>,
        { route: '/admin/users', auth },
    );
}

it('lets admins in', () => {
    renderGuard({ user: ADMIN });
    expect(screen.getByText('Admin page')).toBeVisible();
});

it.each([MEMBER, EDITOR])('tells a $role that the page is for admins', (user) => {
    const { location } = renderGuard({ user });
    expect(screen.getByRole('alert')).toHaveTextContent('You need an admin account to access this page.');
    expect(screen.queryByText('Admin page')).not.toBeInTheDocument();
    expect(location.path).toBe('/admin/users');
});

it('sends visitors to log in, remembering the page', () => {
    const { location } = renderGuard({});
    expect(screen.getByText('Login page')).toBeVisible();
    expect(location.state).toEqual({ from: '/admin/users' });
});

it('waits for the session instead of redirecting', () => {
    const { location } = renderGuard({ loading: true });
    expect(screen.getByRole('progressbar')).toBeVisible();
    expect(screen.queryByText('Admin page')).not.toBeInTheDocument();
    expect(location.path).toBe('/admin/users');
});

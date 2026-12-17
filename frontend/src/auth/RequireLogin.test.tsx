import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { ADMIN, EDITOR, MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import RequireLogin from './RequireLogin';
import type { AuthContextValue } from '../interfaces/Interfaces';

function renderGuard(auth: Partial<AuthContextValue>) {
    return renderApp(
        <Routes>
            <Route element={<RequireLogin />}>
                <Route path="/favorites" element={<p>Private page</p>} />
            </Route>
            <Route path="/login" element={<p>Login page</p>} />
        </Routes>,
        { route: '/favorites', auth },
    );
}

it.each([MEMBER, EDITOR, ADMIN])('lets a $role in', (user) => {
    renderGuard({ user });
    expect(screen.getByText('Private page')).toBeVisible();
});

it('sends visitors to log in, remembering the page', () => {
    const { location } = renderGuard({});
    expect(screen.getByText('Login page')).toBeVisible();
    expect(location.state).toEqual({ from: '/favorites' });
});

it('waits for the session instead of redirecting', () => {
    const { location } = renderGuard({ loading: true });
    expect(screen.getByRole('progressbar')).toBeVisible();
    expect(screen.queryByText('Private page')).not.toBeInTheDocument();
    expect(location.path).toBe('/favorites');
});

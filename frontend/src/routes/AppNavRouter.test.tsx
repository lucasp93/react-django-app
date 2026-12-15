import { screen } from '@testing-library/react';
import { renderApp } from '../../test/render';
import NavRouter from './AppNavRouter';

// Nothing uses this router. Home has its own BrowserRouter, which cannot go inside another one.
jest.mock('../pages/Home', () => () => <p>Home page</p>);

it('shows the bar and the home page', () => {
    renderApp(<NavRouter />);
    expect(screen.getByText('User Manager')).toBeVisible();
    expect(screen.getByText('Home page')).toBeVisible();
    expect(screen.getByRole('link', { name: 'List' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Create' })).toHaveAttribute('href', '/create');
});

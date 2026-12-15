import { screen } from '@testing-library/react';
import { mockApi, reply } from '../../test/api';
import { MEMBER, makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import FavoritesPage from './FavoritesPage';

const URL = 'GET /api/photos/favorites/';
const renderPage = () => renderApp(<FavoritesPage />, { auth: { user: MEMBER } });

it('shows the favorite photos', async () => {
    mockApi({ [URL]: [makePhoto({ is_favorite: true })] });
    renderPage();
    expect(await screen.findByRole('img', { name: 'Beach' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Favorites');
});

it('says when there are none', async () => {
    mockApi({ [URL]: [] });
    renderPage();
    expect(await screen.findByText('You have no favorite photos yet')).toBeVisible();
});

it('drops a photo that is no longer a favorite', async () => {
    mockApi({ [URL]: [makePhoto({ is_favorite: true })], 'DELETE /api/photos/10/favorite/': reply(204) });
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Favorite Beach' }));
    expect(await screen.findByText('You have no favorite photos yet')).toBeVisible();
});

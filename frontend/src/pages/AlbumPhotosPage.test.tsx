import { screen, waitFor } from '@testing-library/react';
import { mockApi, networkError, reply, requests } from '../../test/api';
import { ADMIN, EDITOR, MEMBER, makeAlbum, makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import AlbumPhotosPage from './AlbumPhotosPage';
import type { User } from '../interfaces/Interfaces';

const renderPage = (user: User | null = null) =>
    renderApp(<AlbumPhotosPage />, { route: '/albums/1', path: '/albums/:album_id', auth: { user } });

beforeEach(() => mockApi({ 'GET /api/albums/1/': makeAlbum(), 'GET /api/photos/?album_id=1': [makePhoto()] }));

it('shows the name and photos of the album', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Summer' })).toBeVisible();
    expect(await screen.findByRole('img', { name: 'Beach' })).toBeVisible();
});

it('says when the album is empty', async () => {
    mockApi({ 'GET /api/photos/?album_id=1': [] });
    renderPage();
    expect(await screen.findByText('No photos found')).toBeVisible();
    await screen.findByRole('heading', { name: 'Summer' });
});

it.each([
    ['is missing', reply(404, { name: 'Not an album' })],
    ['cannot be loaded', networkError],
])('still shows the photos when the album %s', async (_, response) => {
    mockApi({ 'GET /api/albums/1/': response });
    renderPage();
    expect(await screen.findByRole('img', { name: 'Beach' })).toBeVisible();
    await waitFor(() => expect(requests()).toHaveLength(2));
    expect(screen.getByRole('heading', { level: 1 })).toBeEmptyDOMElement();
});

it('lets admins add photos', async () => {
    const { user, location } = renderPage(ADMIN);
    await screen.findByRole('img', { name: 'Beach' });
    await screen.findByRole('heading', { name: 'Summer' });
    await user.click(screen.getByRole('link', { name: 'Add photo' }));
    expect(location.path).toBe('/albums/1/photos/new');
});

it.each([null, MEMBER, EDITOR])('hides Add photo from everyone else (%#)', async (user) => {
    renderPage(user);
    await screen.findByRole('img', { name: 'Beach' });
    await screen.findByRole('heading', { name: 'Summer' });
    expect(screen.queryByRole('link', { name: 'Add photo' })).not.toBeInTheDocument();
});

it('shows the name and author of each photo over it', async () => {
    renderApp(<AlbumPhotosPage />, { route: '/albums/1', path: '/albums/:album_id' });
    const photo = makePhoto();
    const name = await screen.findByText(photo.name);
    expect(name.parentElement).toHaveTextContent(`${photo.name}${photo.author}`);
    expect(screen.queryByText(/Author:/)).not.toBeInTheDocument();
});

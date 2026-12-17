import { screen, waitFor } from '@testing-library/react';
import { mockApi, networkError, reply, requests } from '../../test/api';
import { makeAlbum, makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import AlbumGalleryItems from './AlbumGalleryItems';

const URL = 'GET /api/photos/?album_id=1';
const renderCard = () => renderApp(<AlbumGalleryItems album={makeAlbum()} />);

it('shows the album and links to it', async () => {
    mockApi({ [URL]: [makePhoto()] });
    const { user, location } = renderCard();
    await screen.findByRole('img', { name: 'Summer' });
    expect(screen.getByRole('heading', { name: 'Summer' })).toBeVisible();
    expect(screen.getByText('Author: Ann')).toBeVisible();
    await user.click(screen.getByRole('link'));
    expect(location.path).toBe('/albums/1');
});

it('prefers a featured photo as the cover', async () => {
    mockApi({ [URL]: [makePhoto({ url: 'https://x.io/first.jpg' }), makePhoto({ featured: true, url: 'https://x.io/featured.jpg' })] });
    renderCard();
    expect(await screen.findByRole('img', { name: 'Summer' })).toHaveAttribute('src', 'https://x.io/featured.jpg');
});

it('uses the first photo when none is featured', async () => {
    mockApi({ [URL]: [makePhoto({ url: 'https://x.io/first.jpg' }), makePhoto({ url: 'https://x.io/second.jpg' })] });
    renderCard();
    expect(await screen.findByRole('img', { name: 'Summer' })).toHaveAttribute('src', 'https://x.io/first.jpg');
});

it.each([
    ['there are no photos', []],
    ['the server fails', reply(500, { detail: 'Error' })],
    ['the network fails', networkError],
])('shows a placeholder when %s', async (_, response) => {
    mockApi({ [URL]: response });
    renderCard();
    await waitFor(() => expect(requests()).toHaveLength(1));
    expect(await screen.findByTestId('PhotoLibraryIcon')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Summer' })).not.toBeInTheDocument();
});

it('zooms the cover in on hover, like the photos of an album', async () => {
    mockApi({ 'GET /api/photos/?album_id=1': [makePhoto({ featured: true })] });
    renderApp(<AlbumGalleryItems album={makeAlbum()} />);
    const cover = await screen.findByRole('img', { name: 'Summer' });
    expect(cover).toHaveClass('transition-transform', 'group-hover:scale-105');
    expect(cover.parentElement).toHaveClass('overflow-hidden');
    expect(cover.closest('.group')).toBeInTheDocument();
});

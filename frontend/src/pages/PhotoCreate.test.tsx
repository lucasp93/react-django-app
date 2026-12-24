import { screen, waitFor } from '@testing-library/react';
import { deferred, lastRequest, mockApi, reply, requests } from '../../test/api';
import { makeAlbum } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import PhotoCreate from './PhotoCreate';

const renderPage = (id = '1') =>
    renderApp(<PhotoCreate />, { route: `/albums/${id}/photos/new`, path: '/albums/:album_id/photos/new' });

beforeEach(() => mockApi({ 'GET /api/albums/': [makeAlbum()] }));

it('waits for the album', async () => {
    const albums = deferred();
    mockApi({ 'GET /api/albums/': albums.handler });
    renderPage();
    expect(screen.getByRole('progressbar')).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    albums.resolve([makeAlbum()]);
    expect(await screen.findByRole('heading', { name: 'New photo' })).toBeVisible();
});

it('starts with the album, locked, and its author', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'New photo' });
    const album = screen.getByRole('combobox', { name: /Album/ });
    expect(album).toHaveTextContent('Summer');
    expect(album).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('textbox', { name: 'Author' })).toHaveValue('Ann');
});

it('creates the photo and goes back to the album', async () => {
    mockApi({ 'POST /api/photos/': reply(201, {}) });
    const { user, location } = renderPage();
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Lake');
    await user.type(screen.getByRole('textbox', { name: 'Image' }), 'https://example.com/lake.jpg');
    await user.click(screen.getByRole('checkbox', { name: 'Featured' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(location.path).toBe('/albums/1'));
    expect(lastRequest('POST').body).toEqual({
        name: 'Lake',
        author: 'Ann',
        url: 'https://example.com/lake.jpg',
        album: '1',
        featured: true,
        cover: false,
    });
});

it('cancels without saving', async () => {
    const { user, location } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(location.path).toBe('/albums/1');
    expect(requests('POST')).toHaveLength(0);
});

it('stays and explains an API error', async () => {
    mockApi({ 'POST /api/photos/': reply(400, { url: ['Enter a valid URL.'] }) });
    const { user, location } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Url: Enter a valid URL.');
    expect(location.path).toBe('/albums/1/photos/new');
});

it('says when the album does not exist', async () => {
    renderPage('9');
    expect(await screen.findByRole('alert')).toHaveTextContent('This album does not exist.');
});

it('says when the albums cannot be loaded', async () => {
    mockApi({ 'GET /api/albums/': reply(500) });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the album list.');
});

it('shows one field per row, with the image last and the buttons centered', async () => {
    renderPage();
    const image = await screen.findByRole('textbox', { name: 'Image' });
    const grid = image.closest('.grid')!;
    expect(grid).toHaveClass('grid-cols-1');
    expect(grid.className).not.toMatch(/(sm|md|lg):grid-cols/);
    expect(screen.getByRole('button', { name: 'Save' }).parentElement).toHaveClass('justify-center');
    const cells = [...grid.children];
    expect(cells.at(-1)).toHaveClass('col-span-full');
    expect(cells.at(-1)).toContainElement(image);
});

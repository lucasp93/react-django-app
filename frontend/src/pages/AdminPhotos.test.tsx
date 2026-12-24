import { screen, waitFor } from '@testing-library/react';
import { lastRequest, mockApi, reply, requests } from '../../test/api';
import { makeAlbum, makePhoto } from '../../test/fixtures';
import { choose, renderApp } from '../../test/render';
import AdminPhotos from './AdminPhotos';

const LIST = '/api/photos/';

beforeEach(() => {
    mockApi({
        'GET /api/albums/': [makeAlbum(), makeAlbum({ id: 2, name: 'Winter' })],
        [`GET ${LIST}`]: [makePhoto()],
    });
});

it('lists the photos with the name of their album', async () => {
    renderApp(<AdminPhotos />);
    for (const text of ['Beach', 'Summer', 'https://example.com/beach.jpg']) {
        expect(await screen.findByText(text)).toBeVisible();
    }
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Photos');
});

it('creates a photo in the chosen album', async () => {
    mockApi({ [`POST ${LIST}`]: reply(201, {}) });
    const { user } = renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Lake');
    await user.type(screen.getByRole('textbox', { name: 'Author' }), 'Bea');
    await user.type(screen.getByRole('textbox', { name: 'Image' }), 'https://example.com/lake.jpg');
    await choose(user, /Album/, 'Winter');
    await user.click(screen.getByRole('checkbox', { name: 'Featured' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(requests('GET', LIST)).toHaveLength(2));
    expect(lastRequest('POST').body).toEqual({
        name: 'Lake',
        author: 'Bea',
        url: 'https://example.com/lake.jpg',
        album: '2',
        featured: true,
        cover: false,
    });
});

it('edits a photo, keeping its album', async () => {
    mockApi({ [`PUT ${LIST}10/`]: {} });
    const { user } = renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    await user.click(screen.getByRole('button', { name: 'Edit photo 10' }));
    await user.click(screen.getByRole('checkbox', { name: 'Featured' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(requests('GET', LIST)).toHaveLength(2));
    expect(lastRequest('PUT').body).toMatchObject({ album: '1', featured: true, name: 'Beach' });
});

it('says when the albums cannot be loaded', async () => {
    mockApi({ 'GET /api/albums/': reply(500) });
    renderApp(<AdminPhotos />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the album list.');
    expect(await screen.findByText('Beach')).toBeVisible();
});

it('does not save a photo from the device until the storage is available', async () => {
    const { user } = renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Lake');
    await user.click(screen.getByRole('button', { name: 'Upload from device' }));
    await user.upload(screen.getByLabelText('Image: file from the device'), new File(['pixels'], 'lake.jpg', { type: 'image/jpeg' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Uploading photos from the device is not available yet. Add a URL for now.')).toBeVisible();
    expect(requests('POST')).toHaveLength(0);
    // The form keeps what was typed and chosen.
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Lake');
    expect(screen.getByText('lake.jpg')).toBeVisible();
});

const toggle = (name: string) => screen.getByRole('switch', { name });

it.each([
    ['Featured: Beach', { featured: true }],
    ['Cover: Beach', { cover: true }],
])('changes %s from the list', async (name, body) => {
    mockApi({ [`PATCH ${LIST}10/`]: {} });
    const { user } = renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    await user.click(toggle(name));
    await waitFor(() => expect(requests('GET', LIST)).toHaveLength(2));
    expect(lastRequest('PATCH').body).toEqual(body);
});

it('cannot unset the cover, only choose another one', async () => {
    mockApi({ [`GET ${LIST}`]: [makePhoto({ cover: true })] });
    renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    expect(toggle('Cover: Beach')).toBeDisabled();
    expect(toggle('Featured: Beach')).toBeEnabled();
});

it('locks the switches while a photo is being edited', async () => {
    const { user } = renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    await user.click(screen.getByRole('button', { name: 'Edit photo 10' }));
    expect(toggle('Featured: Beach')).toBeDisabled();
    expect(toggle('Cover: Beach')).toBeDisabled();
});

it('says when a change in the list cannot be saved', async () => {
    mockApi({ [`PATCH ${LIST}10/`]: reply(500) });
    const { user } = renderApp(<AdminPhotos />);
    await screen.findByText('Summer');
    await user.click(toggle('Featured: Beach'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the photo.');
    await waitFor(() => expect(toggle('Featured: Beach')).not.toBeChecked());
});

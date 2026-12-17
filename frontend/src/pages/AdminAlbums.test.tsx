import { screen, waitFor } from '@testing-library/react';
import { lastRequest, mockApi, reply, requests } from '../../test/api';
import { makeAlbum } from '../../test/fixtures';
import { choose, renderApp } from '../../test/render';
import AdminAlbums from './AdminAlbums';

beforeEach(() => mockApi({ 'GET /api/albums/': [makeAlbum()] }));

it('lists the albums', async () => {
    renderApp(<AdminAlbums />);
    for (const text of ['Summer', 'Wedding', 'Ann']) expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Albums');
});

it('creates an album', async () => {
    mockApi({ 'POST /api/albums/': reply(201, {}) });
    const { user } = renderApp(<AdminAlbums />);
    await screen.findByText('Summer');
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Winter');
    await choose(user, /Event/, 'Family');
    await user.type(screen.getByRole('textbox', { name: 'Author' }), 'Bea');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(requests('GET')).toHaveLength(2));
    expect(lastRequest('POST').body).toEqual({ name: 'Winter', event: 'family', author: 'Bea' });
});

it('edits an album', async () => {
    mockApi({ 'PUT /api/albums/1/': {} });
    const { user } = renderApp(<AdminAlbums />);
    await user.click(await screen.findByRole('button', { name: 'Edit album 1' }));
    await choose(user, /Event/, 'Birthday');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(requests('GET')).toHaveLength(2));
    expect(lastRequest('PUT').body).toEqual({ name: 'Summer', event: 'birthday', author: 'Ann' });
});

it('warns that the photos are deleted too', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    const { user } = renderApp(<AdminAlbums />);
    await user.click(await screen.findByRole('button', { name: 'Delete album 1' }));
    expect(confirm).toHaveBeenCalledWith('Are you sure you want to delete this album? All of its photos will be deleted too.');
});

import { screen, waitFor } from '@testing-library/react';
import { lastRequest, mockApi, reply } from '../../test/api';
import { makeAlbum, makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import AdminFeatured from './AdminFeatured';

const box = (name: string) => screen.getByRole('checkbox', { name: `Featured: ${name}` });

beforeEach(() => {
    mockApi({
        'GET /api/albums/': [
            makeAlbum({ id: 1, name: 'Reunion', event: 'family' }),
            makeAlbum({ id: 2, name: 'Vows', event: 'wedding' }),
            makeAlbum({ id: 3, name: 'Cake', event: 'birthday' }),
            makeAlbum({ id: 4, name: 'Empty', event: 'wedding' }),
        ],
        'GET /api/photos/': [
            makePhoto({ id: 10, album: 1, name: 'Picnic' }),
            makePhoto({ id: 11, album: 2, name: 'Rings', featured: true }),
            makePhoto({ id: 12, album: 3, name: 'Candles' }),
        ],
    });
});

const tab = (name: string) => screen.getByRole('tab', { name });
const albums = () => screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);

it('has a tab for each type of session, with its featured count', async () => {
    renderApp(<AdminFeatured />);
    await screen.findByRole('img', { name: 'Rings' });
    expect(screen.getAllByRole('tab').map((node) => node.textContent)).toEqual(['Wedding (1)', 'Birthday (0)', 'Family (0)']);
    expect(tab('Wedding (1)')).toHaveAttribute('aria-selected', 'true');
    expect(albums()).toEqual(['Vows · 1 photo']);
    expect(box('Rings')).toBeChecked();
});

it('shows only the photos of the chosen type', async () => {
    const { user } = renderApp(<AdminFeatured />);
    await screen.findByRole('img', { name: 'Rings' });
    await user.click(tab('Family (0)'));
    expect(albums()).toEqual(['Reunion · 1 photo']);
    expect(screen.getByRole('img', { name: 'Picnic' })).toBeVisible();
    expect(screen.queryByRole('img', { name: 'Rings' })).not.toBeInTheDocument();
    expect(box('Picnic')).not.toBeChecked();
});

it('says when a type has no photos', async () => {
    mockApi({ 'GET /api/photos/': [] });
    renderApp(<AdminFeatured />);
    expect(await screen.findByText('There are no photos of this type yet.')).toBeVisible();
});

it.each([['Candles', 12, true, 'Birthday (0)'], ['Rings', 11, false, 'Wedding (1)']])('saves the choice for %s at once', async (name, id, featured, type) => {
    mockApi({ [`PATCH /api/photos/${id}/`]: {} });
    const { user } = renderApp(<AdminFeatured />);
    await screen.findByRole('img', { name: 'Rings' });
    await user.click(tab(type));
    await user.click(box(name));
    await waitFor(() => expect(lastRequest('PATCH').body).toEqual({ featured }));
    expect((box(name) as HTMLInputElement).checked).toBe(featured);
});

it('undoes a choice that could not be saved', async () => {
    mockApi({ 'PATCH /api/photos/10/': reply(500) });
    const { user } = renderApp(<AdminFeatured />);
    await screen.findByRole('img', { name: 'Rings' });
    await user.click(tab('Family (0)'));
    await user.click(box('Picnic'));
    expect(await screen.findByText('Could not save the change.')).toBeVisible();
    expect(box('Picnic')).not.toBeChecked();
});

it('says when the photos cannot be loaded', async () => {
    mockApi({ 'GET /api/photos/': reply(500) });
    renderApp(<AdminFeatured />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the photos.');
});

it('has a slide for every photo of an album, also those out of view', async () => {
    const names = [1, 2, 3, 4, 5, 6].map((number) => `Photo ${number}`);
    mockApi({ 'GET /api/photos/': names.map((name, index) => makePhoto({ id: index + 1, album: 2, name })) });
    renderApp(<AdminFeatured />);
    expect(await screen.findByRole('heading', { name: 'Vows · 6 photos' })).toBeVisible();
    for (const name of names) expect(box(name)).toBeInTheDocument();
});

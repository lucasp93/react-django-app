import { screen, waitFor } from '@testing-library/react';
import { deferred, lastRequest, mockApi, networkError, reply, requests } from '../../test/api';
import { choose, renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import AlbumCreate from './AlbumCreate';

const renderPage = (state?: object) =>
    renderApp(<AlbumCreate />, { route: { pathname: '/albums/new', state }, path: '/albums/new' });

it('shows an empty form', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'New album' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');
    expect(screen.getByRole('textbox', { name: 'Author' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: /Event/ })).not.toHaveTextContent(/Wedding|Birthday|Family/);
});

it('requires every field', () => {
    renderPage();
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Author' })).toBeRequired();
    expect(screen.getByRole('combobox', { name: /Event/ })).toHaveAttribute('aria-required', 'true');
});

it('offers the three events', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('combobox', { name: /Event/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Wedding', 'Birthday', 'Family']);
});

it.each([['wedding', 'Wedding'], ['birthday', 'Birthday'], ['family', 'Family']])(
    'starts with the %s event when opened from its page',
    (event, label) => {
        renderPage({ event });
        expect(screen.getByRole('combobox', { name: /Event/ })).toHaveTextContent(label);
    },
);

it('creates the album and goes to the albums', async () => {
    setToken('abc');
    mockApi({ 'POST /api/albums/': reply(201, {}) });
    const { user, location } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Winter');
    await choose(user, /Event/, 'Family');
    await user.type(screen.getByRole('textbox', { name: 'Author' }), 'Bea');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(location.path).toBe('/albums'));
    const request = lastRequest('POST');
    expect(request.body).toEqual({ name: 'Winter', event: 'family', author: 'Bea' });
    expect(request.headers.get('Authorization')).toBe('Token abc');
});

it('goes back to where it was opened from after saving', async () => {
    mockApi({ 'POST /api/albums/': reply(201, {}) });
    const { user, location } = renderPage({ from: '/portfolio/family', event: 'family' });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(location.path).toBe('/portfolio/family'));
    expect(lastRequest('POST').body).toMatchObject({ event: 'family' });
});

it.each([
    [undefined, '/albums'],
    [{ from: '/portfolio/wedding' }, '/portfolio/wedding'],
])('cancels without saving (%#)', async (state, destination) => {
    const { user, location } = renderPage(state);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(location.path).toBe(destination);
    expect(requests()).toHaveLength(0);
});

it('cannot be sent twice', async () => {
    const saved = deferred();
    mockApi({ 'POST /api/albums/': saved.handler });
    const { user, location } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled();
    saved.resolve({});
    await waitFor(() => expect(location.path).toBe('/albums'));
});

it.each([
    ['a duplicate name', reply(400, { name: ['album with this name already exists.'] }), 'Name: album with this name already exists.'],
    ['a missing permission', reply(403, { detail: 'Forbidden.' }), 'Forbidden.'],
    ['a network error', networkError, 'Could not reach the server. Please try again.'],
])('stays and explains %s', async (_, response, message) => {
    mockApi({ 'POST /api/albums/': response });
    const { user, location } = renderPage();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Summer');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(location.path).toBe('/albums/new');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Summer');
});

it('shows one field per row, with the buttons centered', () => {
    renderPage();
    const grid = screen.getByRole('textbox', { name: 'Name' }).closest('.grid')!;
    expect(grid).toHaveClass('grid-cols-1');
    expect(grid.className).not.toMatch(/(sm|md|lg):grid-cols/);
    expect(screen.getByRole('button', { name: 'Save' }).parentElement).toHaveClass('justify-center');
});

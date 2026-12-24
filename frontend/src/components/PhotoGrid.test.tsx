import type { ComponentProps } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { MEMBER, makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import PhotoGrid from './PhotoGrid';
import type { AuthContextValue } from '../interfaces/Interfaces';

const LIST = 'GET /api/photos/?album_id=1';
const FAVORITE = '/api/photos/10/favorite/';

function renderGrid(auth: Partial<AuthContextValue> = { user: MEMBER }, props: Partial<ComponentProps<typeof PhotoGrid>> = {}) {
    return renderApp(<PhotoGrid endpoint="/api/photos/?album_id=1" emptyMessage="Nothing here" {...props} />, {
        route: '/albums/1',
        path: '/albums/1',
        auth,
    });
}

const heart = (name = 'Beach') => screen.findByRole('button', { name: `Favorite ${name}` });

beforeEach(() => mockApi({ [LIST]: [makePhoto(), makePhoto({ id: 11, name: 'Forest' })] }));

describe('loading', () => {
    it('shows every photo', async () => {
        renderGrid();
        expect(await screen.findByRole('img', { name: 'Beach' })).toBeVisible();
        expect(screen.getByRole('img', { name: 'Forest' })).toBeVisible();
    });

    it('sends the session, as favorites depend on it', async () => {
        setToken('abc');
        renderGrid();
        await heart();
        expect(lastRequest('GET').headers.get('Authorization')).toBe('Token abc');
    });

    it('waits for the session before asking', () => {
        renderGrid({ loading: true });
        expect(screen.getByRole('progressbar')).toBeVisible();
        expect(requests()).toHaveLength(0);
    });

    it('shows the header and a spinner meanwhile', async () => {
        const photos = deferred();
        mockApi({ [LIST]: photos.handler });
        renderGrid({}, { header: <h1>My header</h1> });
        expect(screen.getByRole('heading', { name: 'My header' })).toBeVisible();
        expect(screen.getByRole('progressbar')).toBeVisible();
        photos.resolve([]);
        expect(await screen.findByText('Nothing here')).toBeVisible();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it.each([
        ['the API message', reply(404, { detail: 'Not found.' }), 'Not found.'],
        ['a default message', replyText(500), 'Could not load the photos.'],
        ['a network error', networkError, 'Could not load the photos.'],
    ])('shows %s', async (_, response, message) => {
        mockApi({ [LIST]: response });
        renderGrid();
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('loads again for another endpoint', async () => {
        mockApi({ 'GET /api/photos/?album_id=2': [makePhoto({ id: 20, name: 'Lake' })] });
        const { rerender } = renderGrid();
        await heart();
        rerender(<PhotoGrid endpoint="/api/photos/?album_id=2" emptyMessage="Nothing here" />);
        expect(await screen.findByRole('img', { name: 'Lake' })).toBeVisible();
        expect(screen.queryByRole('img', { name: 'Beach' })).not.toBeInTheDocument();
    });
});

describe('favorites', () => {
    it('marks a photo', async () => {
        mockApi({ [`PUT ${FAVORITE}`]: reply(204) });
        const { user } = renderGrid();
        await user.click(await heart());
        await waitFor(async () => expect(await heart()).toHaveAttribute('aria-pressed', 'true'));
        expect(await heart('Forest')).toHaveAttribute('aria-pressed', 'false');
        expect(requests('PUT', FAVORITE)).toHaveLength(1);
    });

    it('unmarks a photo and keeps it in the grid', async () => {
        mockApi({ [LIST]: [makePhoto({ is_favorite: true })], [`DELETE ${FAVORITE}`]: reply(204) });
        const { user } = renderGrid();
        await user.click(await heart());
        await waitFor(async () => expect(await heart()).toHaveAttribute('aria-pressed', 'false'));
    });

    it('drops it from a grid of favorites', async () => {
        mockApi({ [LIST]: [makePhoto({ is_favorite: true })], [`DELETE ${FAVORITE}`]: reply(204) });
        const { user } = renderGrid({ user: MEMBER }, { favoritesOnly: true });
        await user.click(await heart());
        expect(await screen.findByText('Nothing here')).toBeVisible();
    });

    it('disables only that photo while saving', async () => {
        const saved = deferred();
        mockApi({ [`PUT ${FAVORITE}`]: saved.handler });
        const { user } = renderGrid();
        await user.click(await heart());
        expect(await heart()).toBeDisabled();
        expect(await heart('Forest')).toBeEnabled();
        saved.resolve(new Response(null, { status: 204 }));
        await waitFor(async () => expect(await heart()).toBeEnabled());
    });

    it('sends visitors to log in', async () => {
        const { user, location } = renderGrid({});
        await user.click(await heart());
        expect(location.path).toBe('/login');
        expect(location.state).toEqual({ from: '/albums/1' });
        expect(requests('PUT')).toHaveLength(0);
    });

    it('sends users with an expired session to log in', async () => {
        mockApi({ [`PUT ${FAVORITE}`]: reply(401) });
        const { user, location } = renderGrid();
        await user.click(await heart());
        await waitFor(() => expect(location.path).toBe('/login'));
        expect(location.state).toEqual({ from: '/albums/1' });
    });

    it.each([
        ['the API message', reply(404, { detail: 'Not found.' }), 'Not found.'],
        ['a default message', replyText(500), 'Could not update your favorites.'],
        ['a network error', networkError, 'Could not reach the server. Please try again.'],
    ])('keeps the heart as it was and shows %s', async (_, response, message) => {
        mockApi({ [`PUT ${FAVORITE}`]: response });
        const { user } = renderGrid();
        await user.click(await heart());
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(await heart()).toHaveAttribute('aria-pressed', 'false');
        expect(await heart()).toBeEnabled();
    });
});

it('opens and closes the large photo', async () => {
    const { user } = renderGrid();
    await user.click(await screen.findByRole('button', { name: 'Maximize Forest' }));
    const viewer = await screen.findByRole('dialog', { name: 'Forest' });
    expect(within(viewer).getByRole('img', { name: 'Forest' })).toBeVisible();
    await user.click(within(viewer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('asks for the size and adds the photo to the cart', async () => {
    const { user, cart } = renderGrid({});
    await user.click(await screen.findByRole('button', { name: 'Add Beach to cart' }));
    expect(screen.getByRole('dialog', { name: 'Choose a size for Beach' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cart.addPhoto).toHaveBeenCalledWith(makePhoto(), '4x6', 'portrait');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

describe('album cover', () => {
    const star = (name: string) => screen.findByRole('button', { name: `Cover of the album: ${name}` });
    const covers = () => mockApi({ [LIST]: [makePhoto({ cover: true }), makePhoto({ id: 11, name: 'Forest' })] });

    it('is only offered where it can be chosen', async () => {
        renderGrid();
        await heart();
        expect(screen.queryByRole('button', { name: /Cover of the album/ })).not.toBeInTheDocument();
    });

    it('moves the star to the chosen photo', async () => {
        covers();
        mockApi({ 'PATCH /api/photos/11/': {} });
        const { user } = renderGrid({ user: MEMBER }, { canSetCover: true });
        await user.click(await star('Forest'));
        await waitFor(async () => expect(await star('Forest')).toHaveAttribute('aria-pressed', 'true'));
        expect(await star('Beach')).toHaveAttribute('aria-pressed', 'false');
        expect(lastRequest('PATCH').body).toEqual({ cover: true });
    });

    it('does nothing on the current cover', async () => {
        covers();
        const { user } = renderGrid({ user: MEMBER }, { canSetCover: true });
        await user.click(await star('Beach'));
        expect(requests('PATCH')).toHaveLength(0);
    });

    it('stays as it was when it cannot be saved', async () => {
        covers();
        mockApi({ 'PATCH /api/photos/11/': reply(500) });
        const { user } = renderGrid({ user: MEMBER }, { canSetCover: true });
        await user.click(await star('Forest'));
        expect(await screen.findByRole('alert')).toHaveTextContent('Could not change the album cover.');
        expect(await star('Beach')).toHaveAttribute('aria-pressed', 'true');
    });
});

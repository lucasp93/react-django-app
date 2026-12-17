import { act, screen } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { deferred, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { ADMIN, EDITOR, MEMBER, makeAlbum } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import AlbumGallery from './AlbumGallery';
import type { User } from '../interfaces/Interfaces';

const renderAll = (user: User | null = null) =>
    renderApp(<AlbumGallery />, { route: '/albums', path: '/albums', auth: { user } });

const renderEvent = (event: string, user: User | null = null) =>
    renderApp(<AlbumGallery />, { route: `/portfolio/${event}`, path: '/portfolio/:event', auth: { user } });

it('shows every album', async () => {
    mockApi({
        'GET /api/albums/': [makeAlbum(), makeAlbum({ id: 2, name: 'Winter' })],
        'GET /api/photos/?album_id=1': [],
        'GET /api/photos/?album_id=2': [],
    });
    renderAll();
    expect(await screen.findByRole('heading', { name: 'Summer' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Winter' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Albums');
    await screen.findAllByTestId('PhotoLibraryIcon');
});

it.each(['wedding', 'birthday', 'family'])('shows only the %s albums on their page', async (event) => {
    mockApi({ [`GET /api/albums/?event=${event}`]: [] });
    renderEvent(event);
    expect(await screen.findByText('No albums found')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(new RegExp(event, 'i'));
    expect(requests()).toHaveLength(1);
});

it('does not say it is empty while loading', async () => {
    const albums = deferred();
    mockApi({ 'GET /api/albums/': albums.handler });
    renderAll();
    expect(screen.queryByText('No albums found')).not.toBeInTheDocument();
    albums.resolve([]);
    expect(await screen.findByText('No albums found')).toBeVisible();
});

it('loads the albums of the new event when it changes', async () => {
    mockApi({ 'GET /api/albums/?event=wedding': [], 'GET /api/albums/?event=family': [makeAlbum({ event: 'family' })], 'GET /api/photos/?album_id=1': [] });
    const { user } = renderApp(<><Link to="/portfolio/family">Go</Link><AlbumGallery /></>, {
        route: '/portfolio/wedding',
        path: '/portfolio/:event',
    });
    await screen.findByText('No albums found');
    await user.click(screen.getByRole('link', { name: 'Go' }));
    expect(await screen.findByRole('heading', { name: 'Summer' })).toBeVisible();
});

describe('Add album', () => {
    beforeEach(() => mockApi({ 'GET /api/albums/': [], 'GET /api/albums/?event=family': [] }));

    it('takes admins to the form, remembering where they were', async () => {
        const { user, location } = renderEvent('family', ADMIN);
        await screen.findByText('No albums found');
        await user.click(screen.getByRole('link', { name: 'Add album' }));
        expect(location.path).toBe('/albums/new');
        expect(location.state).toEqual({ from: '/portfolio/family', event: 'family' });
    });

    it.each([null, MEMBER, EDITOR])('is only for admins (%#)', async (user) => {
        renderAll(user);
        await screen.findByText('No albums found');
        expect(screen.queryByRole('link', { name: 'Add album' })).not.toBeInTheDocument();
    });
});

it.each([
    ['a server error', reply(500, { detail: 'Server error' })],
    ['an error with a list', reply(500, [])],
    ['an error page', replyText(502)],
    ['a response that is not a list', { detail: 'Unexpected' }],
    ['a network error', networkError],
])('shows an error, and not a white page, after %s', async (_, response) => {
    mockApi({ 'GET /api/albums/': response });
    renderAll();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the albums.');
    expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.queryByText('No albums found')).not.toBeInTheDocument();
});

it('ignores the response of the event that was left', async () => {
    const wedding = deferred();
    mockApi({
        'GET /api/albums/?event=wedding': wedding.handler,
        'GET /api/albums/?event=family': [],
        'GET /api/photos/?album_id=1': [],
    });
    const { user } = renderApp(<><Link to="/portfolio/family">Go</Link><AlbumGallery /></>, {
        route: '/portfolio/wedding',
        path: '/portfolio/:event',
    });
    await user.click(screen.getByRole('link', { name: 'Go' }));
    await screen.findByText('No albums found');
    await act(async () => {
        wedding.resolve([makeAlbum()]);
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.queryByRole('heading', { name: 'Summer' })).not.toBeInTheDocument();
});

it('ignores the error of the event that was left', async () => {
    const wedding = deferred();
    mockApi({ 'GET /api/albums/?event=wedding': wedding.handler, 'GET /api/albums/?event=family': [] });
    const { user } = renderApp(<><Link to="/portfolio/family">Go</Link><AlbumGallery /></>, {
        route: '/portfolio/wedding',
        path: '/portfolio/:event',
    });
    await user.click(screen.getByRole('link', { name: 'Go' }));
    await screen.findByText('No albums found');
    await act(async () => {
        wedding.resolve(new Response('{}', { status: 500 }));
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('does not show the previous albums under the new title while loading', async () => {
    const family = deferred();
    mockApi({
        'GET /api/albums/?event=wedding': [makeAlbum()],
        'GET /api/albums/?event=family': family.handler,
        'GET /api/photos/?album_id=1': [],
    });
    const { user } = renderApp(<><Link to="/portfolio/family">Go</Link><AlbumGallery /></>, {
        route: '/portfolio/wedding',
        path: '/portfolio/:event',
    });
    await screen.findByRole('heading', { name: 'Summer' });
    await user.click(screen.getByRole('link', { name: 'Go' }));
    expect(screen.queryByRole('heading', { name: 'Summer' })).not.toBeInTheDocument();
    family.resolve([]);
    expect(await screen.findByText('No albums found')).toBeVisible();
});

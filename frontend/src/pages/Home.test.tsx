/** The whole app, with its real providers and routes. Only the backend is fake. */
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { lastRequest, mockApi, networkError, reply } from '../../test/api';
import { ADMIN, EDITOR, MEMBER, SIZES, makeAlbum, makePhoto, makePlacedOrder } from '../../test/fixtures';
import { getToken, setToken } from '../auth/api';
import Home from './Home';
import type { User } from '../interfaces/Interfaces';

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const EMPTY_STATS = {
    months: [],
    statuses: { completed: 0, pending: 0, cancelled: 0 },
    sales: '0.00',
    customers: 0,
    average_sale: '0.00',
    timeline: [],
    top_photos: [],
};

async function visit(path: string, account?: User) {
    window.history.replaceState(null, '', path);
    if (account) {
        setToken('abc');
        mockApi({ 'GET /api/users/me/': account });
    }
    const user = userEvent.setup();
    render(<Home />);
    // Lets the first requests and the focus of the forms finish.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve)));
    return user;
}

const main = () => within(screen.getByRole('main'));
const expectPath = (path: string) => waitFor(() => expect(window.location.pathname).toBe(path));

async function logIn(user: UserEvent) {
    await user.type(await main().findByRole('textbox', { name: 'Username or email' }), 'member');
    await user.type(screen.getByLabelText(/^Password/), 'secret');
    await user.click(main().getByRole('button', { name: 'Log in' }));
}

async function logOut(user: UserEvent, response: () => unknown = reply(204)) {
    mockApi({ 'POST /api/auth/logout/': response });
    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Logout' }));
    await waitFor(() => expect(getToken()).toBeNull());
}

beforeEach(() => {
    mockApi({
        'GET /api/orders/sizes/': SIZES,
        'GET /api/photos/?featured=True': [],
        'GET /api/albums/': [],
        'GET /api/albums/?event=family': [],
        'GET /api/albums/1/': makeAlbum(),
        'GET /api/photos/?album_id=1': [],
        'GET /api/photos/favorites/': [],
        'GET /api/orders/mine/': [],
        'GET /api/users/': [],
        'GET /api/photos/': [],
        'GET /api/settings/usage/': { album_types: {}, roles: {} },
        'GET /api/orders/?number=&first_name=&last_name=&email=': [],
        [`GET /api/orders/stats/?${new URLSearchParams({ tz: TIME_ZONE })}`]: EMPTY_STATS,
    });
});

it('has the navigation, the cart and the footer', async () => {
    await visit('/');
    expect(screen.getByRole('banner')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open cart, 0 photos' })).toBeVisible();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('React Python App');
});

describe('public pages', () => {
    it.each([
        ['/', 'No featured photos yet'],
        ['/login', 'Username or email'],
        ['/register', 'Create an account'],
        ['/reset-password', 'Send link'],
        ['/reset-password/confirm', 'Choose a new password'],
        ['/checkout', 'Finish order'],
        ['/contact', 'Send message'],
        ['/about-me', 'About Me'],
        ['/info/experiences', 'The Experience'],
        ['/info/testimonials', 'Testimonials'],
        ['/portfolio/family', 'No albums found'],
        ['/albums', 'No albums found'],
        ['/albums/1', 'No photos found'],
    ])('%s is open to visitors', async (path, text) => {
        await visit(path);
        expect((await main().findAllByText(text))[0]).toBeVisible();
        expect(window.location.pathname).toBe(path);
    });
});

describe('pages that need an account', () => {
    const PAGES = [['/favorites', 'Favorites'], ['/orders', 'My orders']];

    it.each(PAGES)('%s opens for users', async (path, title) => {
        await visit(path, MEMBER);
        expect(await main().findByRole('heading', { level: 1, name: title })).toBeVisible();
    });

    it.each(PAGES)('%s sends visitors to log in', async (path) => {
        await visit(path);
        await expectPath('/login');
    });
});

describe('admin pages', () => {
    const PAGES = [
        ['/admin/users', 'Users'],
        ['/admin/albums', 'Albums'],
        ['/admin/photos', 'Photos'],
        ['/admin/featured', 'Featured photos'],
        ['/admin/orders', 'Orders'],
        ['/admin/discounts', 'Discount codes'],
        ['/admin/announcements', 'Announcements'],
        ['/admin/statistics', 'Statistics'],
        ['/admin/settings', 'Settings'],
        ['/albums/new', 'New album'],
        ['/albums/1/photos/new', 'New photo'],
    ];

    it.each(PAGES)('%s opens for admins', async (path, title) => {
        await visit(path, ADMIN);
        expect((await main().findAllByRole('heading', { name: title }))[0]).toBeVisible();
        expect(window.location.pathname).toBe(path);
    });

    it.each(PAGES)('%s is closed to users', async (path) => {
        await visit(path, MEMBER);
        expect(await main().findByText('You need an admin account to access this page.')).toBeVisible();
    });

    it.each(PAGES)('%s is closed to editors', async (path) => {
        await visit(path, EDITOR);
        expect(await main().findByText('You need an admin account to access this page.')).toBeVisible();
    });

    it.each(PAGES)('%s sends visitors to log in', async (path) => {
        await visit(path);
        await expectPath('/login');
    });
});

describe('journeys', () => {
    it('logs in and returns to the page that was asked for', async () => {
        mockApi({ 'POST /api/auth/login/': { token: 'new', user: MEMBER } });
        const user = await visit('/favorites');
        await logIn(user);
        expect(await main().findByRole('heading', { name: 'Favorites' })).toBeVisible();
        await expectPath('/favorites');
        expect(getToken()).toBe('new');
    });

    it('signs up, logs in and returns to the page that was asked for', async () => {
        mockApi({ 'POST /api/auth/register/': reply(201, {}), 'POST /api/auth/login/': { token: 'new', user: MEMBER } });
        const user = await visit('/orders');
        await user.click(await main().findByRole('link', { name: 'Sign up' }));
        await user.type(main().getByRole('textbox', { name: 'Username' }), 'member');
        await user.type(main().getByRole('textbox', { name: 'Email' }), 'member@example.com');
        await user.type(screen.getByLabelText(/^Password/), 'secret');
        await user.type(screen.getByLabelText(/^Confirm password/), 'secret');
        await user.click(main().getByRole('button', { name: 'Sign up' }));
        expect(await main().findByText('Account created. You can log in now.')).toBeVisible();
        await logIn(user);
        expect(await main().findByRole('heading', { name: 'My orders' })).toBeVisible();
    });

    it('logs out from a public page and goes home', async () => {
        const user = await visit('/about-me', MEMBER);
        await logOut(user);
        await expectPath('/');
        expect(await screen.findByText('No featured photos yet')).toBeInTheDocument();
    });

    it.each<[string, User, string, () => unknown]>([
        ['/orders', MEMBER, 'My orders', reply(204)],
        ['/favorites', MEMBER, 'Favorites', reply(204)],
        ['/admin/users', ADMIN, 'Users', reply(204)],
        ['/orders', MEMBER, 'My orders', reply(401)],
        ['/orders', MEMBER, 'My orders', networkError],
    ])('goes home when logging out from %s (%#)', async (path, account, title, response) => {
        const user = await visit(path, account);
        await main().findByRole('heading', { level: 1, name: title });
        await logOut(user, response);
        expect(await screen.findByText('No featured photos yet')).toBeInTheDocument();
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
        expect(window.location.pathname).toBe('/');
    });

    it('goes from the login to the reset of the password', async () => {
        const user = await visit('/login');
        await user.click(main().getByRole('link', { name: 'Forgot or change your password?' }));
        expect(await main().findByRole('heading', { name: 'Reset password' })).toBeVisible();
    });

    it('fills in the email when a logged-in user opens the reset of the password', async () => {
        await visit('/reset-password', MEMBER);
        await waitFor(() => expect(document.querySelector('input[name=email]')).toHaveValue(MEMBER.email));
    });

    it.each([undefined, MEMBER, ADMIN])('sets a new password from the link and ends in the login (%#)', async (account) => {
        mockApi({ 'POST /api/auth/password-reset/confirm/': reply(204), 'POST /api/auth/logout/': reply(401) });
        const user = await visit('/reset-password/confirm#uid=MQ&token=abc-123', account);
        await user.type(screen.getByLabelText(/^New password/), 'brand-new-passphrase-42');
        await user.type(screen.getByLabelText(/^Confirm new password/), 'brand-new-passphrase-42');
        await user.click(main().getByRole('button', { name: 'Change password' }));
        expect(await main().findByText('Password changed. Log in with the new one.')).toBeVisible();
        await expectPath('/login');
        expect(window.location.hash).toBe('');
        expect(getToken()).toBeNull();
    });

    it('leaves a private page when the session expires', async () => {
        mockApi({ 'GET /api/orders/mine/': reply(401, { detail: 'Token has expired.' }) });
        await visit('/orders', MEMBER);
        await expectPath('/login');
        expect(getToken()).toBeNull();
    });

    it('orders a photo as a guest, from the album to the confirmation', async () => {
        mockApi({
            'GET /api/photos/?album_id=1': [makePhoto()],
            'POST /api/orders/': reply(201, makePlacedOrder()),
        });
        const user = await visit('/albums/1');

        await user.click(await main().findByRole('button', { name: 'Add Beach to cart' }));
        await user.click(await screen.findByRole('button', { name: /8 × 10 in/ }));
        await user.click(screen.getByRole('button', { name: 'Add to cart' }));
        await user.click(await screen.findByRole('button', { name: 'Open cart, 1 photos' }));
        await user.click(await screen.findByRole('link', { name: 'Checkout' }));
        await user.click(await screen.findByRole('button', { name: 'Finish order' }));

        await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Carla');
        await user.type(screen.getByRole('textbox', { name: 'Last name' }), 'Diaz');
        await user.type(screen.getByRole('textbox', { name: 'Phone number' }), '555 1234');
        await user.type(screen.getByRole('textbox', { name: 'Email' }), 'carla@example.com');
        await user.click(screen.getByRole('button', { name: 'Place order' }));

        expect(await screen.findByText('ORD-12')).toBeVisible();
        expect(lastRequest('POST').body).toMatchObject({ items: [{ photo: 10, size: '8x10', quantity: 1 }] });
        await waitFor(() => expect(JSON.parse(localStorage.getItem('cart')!)).toEqual([]));
    });
});

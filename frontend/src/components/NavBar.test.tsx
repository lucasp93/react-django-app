import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { ADMIN, EDITOR, MEMBER } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import NavBar from './NavBar';
import type { AuthContextValue, User } from '../interfaces/Interfaces';

const renderNav = (auth: Partial<AuthContextValue> = {}) => renderApp(<NavBar />, { route: '/start', auth });

async function openUserMenu(auth: Partial<AuthContextValue> = {}) {
    const view = renderNav(auth);
    await view.user.click(screen.getByRole('button', { name: 'Open settings' }));
    return { ...view, menu: within(await screen.findByRole('menu')) };
}

it('links home', async () => {
    const { user, location } = renderNav();
    await user.click(screen.getByRole('link', { name: 'Home' }));
    expect(location.path).toBe('/');
});

it('has the cart', () => {
    renderApp(<NavBar />, { cart: { count: 3 } });
    expect(screen.getByRole('button', { name: 'Open cart, 3 photos' })).toBeVisible();
});

it('has the language menu between the cart and the user menu', () => {
    renderNav();
    const names = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'));
    expect(names.slice(-3)).toEqual(['Open cart, 0 photos', 'Language: English', 'Open settings']);
});

it('translates its links to the chosen language', async () => {
    const { user } = renderNav();
    await user.click(screen.getByRole('button', { name: 'Language: English' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Español (ES)' }));
    for (const name of ['Portafolio', 'Información', 'Sobre mí', 'Contacto']) {
        expect(screen.getByRole('button', { name })).toBeVisible();
    }
    expect(screen.getByRole('button', { name: 'Abrir ajustes' })).toBeVisible();
});

describe('desktop menu', () => {
    it.each([['About Me', '/about-me'], ['Contact', '/contact']])('%s goes to %s', async (label, path) => {
        const { user, location } = renderNav();
        await user.click(screen.getByRole('button', { name: label }));
        expect(location.path).toBe(path);
    });

    it.each([
        ['Portfolio', 'Wedding', '/portfolio/wedding'],
        ['Portfolio', 'Birthday', '/portfolio/birthday'],
        ['Portfolio', 'Family', '/portfolio/family'],
        ['Info', 'Experiences', '/info/experiences'],
        ['Info', 'Testimonials', '/info/testimonials'],
    ])('%s > %s goes to %s', async (menu, item, path) => {
        const { user, location } = renderNav();
        await user.click(screen.getByRole('button', { name: menu }));
        await user.click(await screen.findByRole('menuitem', { name: item }));
        expect(location.path).toBe(path);
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    });

    it('opens on hover and closes shortly after the pointer leaves', async () => {
        const { user, location } = renderNav();
        const button = screen.getByRole('button', { name: 'Portfolio' });
        await user.hover(button);
        expect(await screen.findByRole('menuitem', { name: 'Wedding' })).toBeInTheDocument();
        await user.unhover(button);
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
        expect(location.path).toBe('/start');
    });

    it('stays open while the pointer moves into the submenu', async () => {
        const { user } = renderNav();
        const button = screen.getByRole('button', { name: 'Portfolio' });
        await user.hover(button);
        const item = await screen.findByRole('menuitem', { name: 'Wedding' });
        // Without yielding, so that the grace period cannot run out on a slow machine.
        fireEvent.mouseOut(button, { relatedTarget: document.body });
        fireEvent.mouseOver(item, { relatedTarget: document.body });
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 250)));
        expect(screen.getByRole('menuitem', { name: 'Wedding' })).toBeInTheDocument();
    });

    it('closes with Escape', async () => {
        const { user } = renderNav();
        await user.click(screen.getByRole('button', { name: 'Info' }));
        await screen.findByRole('menu');
        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    });
});

describe('mobile menu', () => {
    it('lists the submenu items directly', async () => {
        const { user } = renderNav();
        await user.click(screen.getByRole('button', { name: 'Open menu' }));
        const items = within(await screen.findByRole('menu')).getAllByRole('menuitem');
        expect(items.map((item) => item.textContent)).toEqual(
            ['Wedding', 'Birthday', 'Family', 'Experiences', 'Testimonials', 'About Me', 'Contact'],
        );
    });

    it.each([['Family', '/portfolio/family'], ['Testimonials', '/info/testimonials'], ['Contact', '/contact']])(
        '%s goes to %s',
        async (label, path) => {
            const { user, location } = renderNav();
            await user.click(screen.getByRole('button', { name: 'Open menu' }));
            await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: label }));
            expect(location.path).toBe(path);
        },
    );
});

describe('user menu', () => {
    it.each<[string, User | null, string[]]>([
        ['a visitor', null, ['Login']],
        ['a user', MEMBER, ['My orders', 'Favorites', 'Logout']],
        ['an editor', EDITOR, ['My orders', 'Favorites', 'Logout']],
        ['an admin', ADMIN, ['Users', 'Albums', 'Photos', 'Featured', 'Orders', 'Discounts', 'Announcements', 'Statistics', 'Settings', 'Logout']],
    ])('shows %s their options', async (_, account, options) => {
        const { menu } = await openUserMenu({ user: account });
        expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(options);
    });

    it.each<[string, User | null, string]>([
        ['Login', null, '/login'],
        ['My orders', MEMBER, '/orders'],
        ['Favorites', MEMBER, '/favorites'],
        ['Users', ADMIN, '/admin/users'],
        ['Albums', ADMIN, '/admin/albums'],
        ['Photos', ADMIN, '/admin/photos'],
        ['Featured', ADMIN, '/admin/featured'],
        ['Orders', ADMIN, '/admin/orders'],
        ['Discounts', ADMIN, '/admin/discounts'],
        ['Announcements', ADMIN, '/admin/announcements'],
        ['Statistics', ADMIN, '/admin/statistics'],
        ['Settings', ADMIN, '/admin/settings'],
    ])('%s navigates (%#)', async (option, account, path) => {
        const { user, menu, location } = await openUserMenu({ user: account });
        await user.click(menu.getByRole('menuitem', { name: option }));
        expect(location.path).toBe(path);
    });

    it('logs out and goes home', async () => {
        const { user, menu, auth, location } = await openUserMenu({ user: MEMBER });
        await user.click(menu.getByRole('menuitem', { name: 'Logout' }));
        expect(auth.logout).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(location.path).toBe('/'));
    });

    it('logs out when already at home', async () => {
        const { user, auth } = renderApp(<NavBar />, { route: '/', auth: { user: MEMBER } });
        await user.click(screen.getByRole('button', { name: 'Open settings' }));
        await user.click(await screen.findByRole('menuitem', { name: 'Logout' }));
        await waitFor(() => expect(auth.logout).toHaveBeenCalledTimes(1));
    });

    it('logs out only after going home', async () => {
        const seen: string[] = [];
        const { user, menu, location } = await openUserMenu({
            user: MEMBER,
            logout: jest.fn(async () => void seen.push('logout')),
        });
        await user.click(menu.getByRole('menuitem', { name: 'Logout' }));
        await waitFor(() => expect(seen).toHaveLength(1));
        expect(location.path).toBe('/');
    });

    it('does not log out on other navigation', async () => {
        const { user, menu, auth } = await openUserMenu({ user: MEMBER });
        await user.click(menu.getByRole('menuitem', { name: 'Favorites' }));
        expect(auth.logout).not.toHaveBeenCalled();
    });

    it('shows the initial of the user', () => {
        renderNav({ user: MEMBER });
        expect(screen.getByRole('button', { name: 'Open settings' })).toHaveTextContent('M');
    });
});

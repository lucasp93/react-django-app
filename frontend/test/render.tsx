import type { ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from '../src/auth/AuthContext';
import { CartContext } from '../src/cart/CartContext';
import type { AuthContextValue, CartContextValue } from '../src/interfaces/Interfaces';

interface Options {
    /** Where the app starts, with its navigation state. */
    route?: string | { pathname: string; hash?: string; state?: unknown };
    /** The route pattern of the component. Going anywhere else unmounts it. */
    path?: string;
    auth?: Partial<AuthContextValue>;
    cart?: Partial<CartContextValue>;
}

/** Renders a component inside a router and with the session and cart that the test needs. */
export function renderApp(ui: ReactElement, { route = '/', path = '*', auth = {}, cart = {} }: Options = {}) {
    const authValue: AuthContextValue = {
        user: null,
        loading: false,
        isAdmin: auth.user?.role === 'admin',
        login: jest.fn(async () => {}),
        logout: jest.fn(async () => {}),
        refreshUser: jest.fn(async () => {}),
        ...auth,
    };
    const cartValue: CartContextValue = {
        items: [],
        prices: new Map([['4x6', 3], ['8x10', 12]]),
        pricesError: '',
        count: 0,
        total: 0,
        addPhoto: jest.fn(),
        setQuantity: jest.fn(),
        removePhotos: jest.fn(),
        clear: jest.fn(),
        ...cart,
    };
    const current: { path: string; state: unknown } = { path: '', state: null };

    function LocationSpy() {
        const { pathname, state } = useLocation();
        Object.assign(current, { path: pathname, state });
        return null;
    }

    const tree = (element: ReactElement) => (
        <MemoryRouter initialEntries={[route]}>
            <AuthContext.Provider value={authValue}>
                <CartContext.Provider value={cartValue}>
                    <Routes>
                        <Route path={path} element={element} />
                        {path !== '*' && <Route path="*" element={null} />}
                    </Routes>
                    <LocationSpy />
                </CartContext.Provider>
            </AuthContext.Provider>
        </MemoryRouter>
    );

    const user = userEvent.setup();
    const view = render(tree(ui));
    return {
        ...view,
        rerender: (element: ReactElement) => view.rerender(tree(element)),
        user,
        auth: authValue,
        cart: cartValue,
        location: current,
    };
}

/** Picks an option of a Material UI select. */
export async function choose(user: UserEvent, label: string | RegExp, option: string | RegExp) {
    await user.click(screen.getByRole('combobox', { name: label }));
    await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
}

import { screen, waitFor, within } from '@testing-library/react';
import { makeCartItem } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import CartButton from './CartButton';
import type { CartContextValue } from '../interfaces/Interfaces';

async function openCart(cart: Partial<CartContextValue> = {}) {
    const view = renderApp(<CartButton />, { cart });
    await view.user.click(screen.getByRole('button', { name: /^Open cart/ }));
    return { ...view, drawer: within(await screen.findByRole('dialog', { name: 'Cart' })) };
}

const expectClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

const FULL = { items: [makeCartItem({ quantity: 2 })], count: 2, total: 6 };

it.each([0, 1, 7])('shows how many photos are in the cart (%i)', (count) => {
    renderApp(<CartButton />, { cart: { count } });
    const button = screen.getByRole('button', { name: `Open cart, ${count} photos` });
    if (count) expect(button).toHaveTextContent(String(count));
});

it('starts closed', () => {
    renderApp(<CartButton />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('opens with the photos and the total', async () => {
    const { drawer } = await openCart(FULL);
    expect(drawer.getByRole('heading', { name: 'Your cart' })).toBeVisible();
    expect(drawer.getByText('Beach')).toBeVisible();
    expect(drawer.getAllByText('$6.00')).toHaveLength(2);
});

it('has no checkout when empty', async () => {
    const { drawer } = await openCart();
    expect(drawer.getByText('Your cart is empty')).toBeVisible();
    expect(drawer.queryByRole('link', { name: 'Checkout' })).not.toBeInTheDocument();
});

it('goes to the checkout and closes', async () => {
    const { user, drawer, location } = await openCart(FULL);
    await user.click(drawer.getByRole('link', { name: 'Checkout' }));
    expect(location.path).toBe('/checkout');
    await expectClosed();
});

it.each(['Close cart', 'Keep shopping'])('"%s" closes it', async (name) => {
    const { user, drawer } = await openCart(FULL);
    await user.click(drawer.getByRole('button', { name }));
    await expectClosed();
});

it('Escape closes it', async () => {
    const { user } = await openCart();
    await user.keyboard('{Escape}');
    await expectClosed();
});

import { screen, within } from '@testing-library/react';
import { makeCartItem } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { CartItems, CartTotal } from './CartItems';

describe('CartItems', () => {
    const item = makeCartItem({ quantity: 3 });

    it('says when the cart is empty', () => {
        renderApp(<CartItems />);
        expect(screen.getByText('Your cart is empty')).toBeVisible();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    it('shows each photo with its size, price, quantity and subtotal', () => {
        const { container } = renderApp(<CartItems />, {
            cart: { items: [item, makeCartItem({ photoId: 11, name: 'Forest', size: '8x10' })] },
        });
        expect(screen.getAllByRole('listitem')).toHaveLength(2);
        const row = within(screen.getByRole('listitem', { name: 'Beach, 4 × 6 in' }));
        expect(row.getByText('Beach')).toBeVisible();
        expect(row.getByText('4 × 6 in · $3.00')).toBeVisible();
        expect(row.getByText('3')).toBeVisible();
        expect(row.getByText('$9.00')).toBeVisible();
        expect(container.querySelector('img')).toHaveAttribute('src', item.url);
    });

    it.each([
        ['Increase', 4],
        ['Decrease', 2],
        ['Remove', 0],
    ])('%s sets the quantity to %i', async (action, quantity) => {
        const { user, cart } = renderApp(<CartItems />, { cart: { items: [item] } });
        await user.click(screen.getByRole('button', { name: `${action} Beach, 4 × 6 in` }));
        expect(cart.setQuantity).toHaveBeenCalledWith(item, quantity);
    });

    it('changes the size that was clicked', async () => {
        const large = makeCartItem({ size: '8x10' });
        const { user, cart } = renderApp(<CartItems />, { cart: { items: [item, large] } });
        await user.click(screen.getByRole('button', { name: 'Increase Beach, 8 × 10 in' }));
        expect(cart.setQuantity).toHaveBeenCalledWith(large, 2);
    });

    it.each([
        [1, 'Decrease', 'Increase'],
        [99, 'Increase', 'Decrease'],
    ])('at %i, disables %s but not %s', (quantity, disabled, enabled) => {
        renderApp(<CartItems />, { cart: { items: [makeCartItem({ quantity })] } });
        expect(screen.getByRole('button', { name: new RegExp(`^${disabled}`) })).toBeDisabled();
        expect(screen.getByRole('button', { name: new RegExp(`^${enabled}`) })).toBeEnabled();
    });

    it('shows no prices until they load', () => {
        renderApp(<CartItems />, { cart: { items: [item], prices: null } });
        expect(screen.getByText('4 × 6 in')).toBeVisible();
        expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
    });

    it('shows why there are no prices', () => {
        renderApp(<CartItems />, { cart: { items: [item], prices: null, pricesError: 'No prices' } });
        expect(screen.getByRole('alert')).toHaveTextContent('No prices');
    });
});

describe('CartTotal', () => {
    it('shows the total', () => {
        renderApp(<CartTotal />, { cart: { total: 1234.5 } });
        expect(screen.getByText('Total')).toBeVisible();
        expect(screen.getByText('$1,234.50')).toBeVisible();
    });

    it('shows a dash until the prices load', () => {
        renderApp(<CartTotal />, { cart: { prices: null } });
        expect(screen.getByText('–')).toBeVisible();
    });
});

it('says the orientation of each print', () => {
    renderApp(<CartItems />, { cart: { items: [makeCartItem({ orientation: 'landscape' })] } });
    expect(screen.getByRole('listitem', { name: 'Beach, 4 × 6 in, Landscape' })).toBeVisible();
});

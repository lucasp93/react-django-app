import { act, screen, waitFor } from '@testing-library/react';
import { mockApi, reply } from '../../test/api';
import { MEMBER, makeCartItem, makePlacedOrder } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import Checkout from './Checkout';
import type { CartContextValue } from '../interfaces/Interfaces';
import { SESSION_IDLE_EVENT } from '../constants/app.constant';

const FULL = { items: [makeCartItem({ quantity: 3 })], count: 3, total: 9 };
const finish = () => screen.getByRole('button', { name: 'Finish order' });

function renderCheckout(cart: Partial<CartContextValue> = FULL, loading = false) {
    return renderApp(<Checkout />, { route: '/checkout', path: '/checkout', auth: { user: MEMBER, loading }, cart });
}

async function placeOrder(emailSent: boolean) {
    mockApi({ 'POST /api/orders/': reply(201, makePlacedOrder({ email_sent: emailSent })) });
    // The cart context is fixed here, so emptying it is done on the same array.
    const items = [makeCartItem()];
    const view = renderCheckout({ items, clear: () => void items.splice(0) });
    await view.user.click(finish());
    await view.user.click(screen.getByRole('button', { name: 'Place order' }));
    await screen.findByRole('heading', { name: 'Thank you!' });
    return view;
}

it('shows the cart and its total', () => {
    renderCheckout();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Checkout');
    expect(screen.getByRole('listitem', { name: 'Beach, 4 × 6 in' })).toBeVisible();
    expect(screen.getAllByText('$9.00')).toHaveLength(2);
    expect(finish()).toBeEnabled();
});

it('cannot finish an empty cart', () => {
    renderCheckout({});
    expect(screen.getByText('Your cart is empty')).toBeVisible();
    expect(finish()).toBeDisabled();
});

it('cannot finish without prices', () => {
    renderCheckout({ ...FULL, prices: null });
    expect(finish()).toBeDisabled();
});

it('cannot finish while the session loads, as it prefills the details', () => {
    renderCheckout(FULL, true);
    expect(finish()).toBeDisabled();
});

it('keeps shopping', async () => {
    const { user, location } = renderCheckout();
    await user.click(screen.getByRole('link', { name: 'Keep shopping' }));
    expect(location.path).toBe('/albums');
});

it('asks for the details, and can cancel', async () => {
    const { user } = renderCheckout();
    await user.click(finish());
    expect(screen.getByRole('dialog', { name: 'Your details' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(finish()).toBeEnabled();
});

describe('after ordering', () => {
    it('shows the order number and where it was emailed', async () => {
        await placeOrder(true);
        expect(screen.getByText('ORD-12')).toBeVisible();
        expect(screen.getByRole('alert')).toHaveTextContent('We sent the order details to carla@example.com.');
    });

    it('warns when the email was not sent', async () => {
        await placeOrder(false);
        expect(screen.getByText('ORD-12')).toBeVisible();
        expect(screen.getByRole('alert')).toHaveTextContent('the confirmation email could not be sent');
    });

    it('goes back to the albums', async () => {
        const { user, location } = await placeOrder(true);
        await user.click(screen.getByRole('link', { name: 'Keep shopping' }));
        expect(location.path).toBe('/albums');
    });
});

describe('when the session closes for inactivity', () => {
    const closeSession = () =>
        act(() => {
            window.dispatchEvent(new Event(SESSION_IDLE_EVENT));
        });

    it('closes the form with the personal details', async () => {
        const { user } = renderCheckout();
        await user.click(finish());
        expect(screen.getByRole('dialog', { name: 'Your details' })).toBeVisible();
        closeSession();
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('hides the confirmation with the email', async () => {
        await placeOrder(true);
        closeSession();
        expect(screen.queryByText(/carla@example.com/)).not.toBeInTheDocument();
    });
});

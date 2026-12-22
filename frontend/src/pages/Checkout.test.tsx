import { act, screen, waitFor } from '@testing-library/react';
import { lastRequest, mockApi, reply } from '../../test/api';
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

describe('discount code', () => {
    const VALIDATE = 'POST /api/discount-codes/validate/';
    const apply = async (user: ReturnType<typeof renderCheckout>['user'], code = 'ABCD-2345') => {
        await user.type(screen.getByRole('textbox', { name: 'Code' }), code);
        await user.click(screen.getByRole('button', { name: 'Apply code' }));
    };

    it('cannot be applied without a code', () => {
        renderCheckout();
        expect(screen.getByRole('button', { name: 'Apply code' })).toBeDisabled();
    });

    it('takes the percentage off the total and lists it between the photos and the total', async () => {
        mockApi({ [VALIDATE]: { code: 'ABCD-2345', percentage: 30 } });
        const { user } = renderCheckout();
        await apply(user);
        expect(await screen.findByText('Discount applied: 30% off.')).toBeVisible();
        expect(screen.queryByText(/ABCD-2345/)).not.toBeInTheDocument();
        expect(lastRequest('POST', '/api/discount-codes/validate/').body).toEqual({ code: 'ABCD-2345' });
        expect(screen.getByText('Subtotal').nextSibling).toHaveTextContent('$9.00');
        expect(screen.getByText('Discount (30%)').nextSibling).toHaveTextContent('−$2.70');
        expect(screen.getByText('Total').nextSibling).toHaveTextContent('$6.30');
    });

    it('works out other percentages', async () => {
        mockApi({ [VALIDATE]: { code: 'ABCD-2345', percentage: 50 } });
        const view = renderCheckout();
        await apply(view.user);
        await screen.findByText('Subtotal');
        expect(screen.getByText('Total').nextSibling).toHaveTextContent('$4.50');
    });

    it('can be removed', async () => {
        mockApi({ [VALIDATE]: { code: 'ABCD-2345', percentage: 30 } });
        const { user } = renderCheckout();
        await apply(user);
        await user.click(await screen.findByRole('button', { name: 'Remove' }));
        expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'Code' })).toBeVisible();
    });

    it.each([
        ['a code that is not valid', reply(400, { code: ['This code is not valid.'] }), 'This code is not valid.'],
        ['a server error', reply(500), 'Something went wrong. Please try again.'],
    ])('says so for %s, and takes nothing off', async (_name, handler, message) => {
        mockApi({ [VALIDATE]: handler });
        const { user } = renderCheckout();
        await apply(user, 'NOPE');
        expect(await screen.findByText(message)).toBeVisible();
        expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
    });

    it('is sent with the order, which shows the discount afterwards', async () => {
        mockApi({
            [VALIDATE]: { code: 'ABCD-2345', percentage: 30 },
            'POST /api/orders/': reply(201, makePlacedOrder({ subtotal: '9.00', discount_code: 'ABCD-2345', discount_percent: 30, discount_amount: '2.70', total: '6.30' })),
        });
        const items = [makeCartItem({ quantity: 3 })];
        const { user } = renderCheckout({ items, total: 9, count: 3, clear: () => void items.splice(0) });
        await apply(user);
        await screen.findByText('Subtotal');
        await user.click(finish());
        await user.click(screen.getByRole('button', { name: 'Place order' }));
        expect(await screen.findByRole('heading', { name: 'Thank you!' })).toBeVisible();
        expect(lastRequest('POST', '/api/orders/').body).toMatchObject({ discount_code: 'ABCD-2345' });
        const message = screen.getByText(/Discount \(30%\): −\$2\.70/);
        expect(message).toHaveTextContent('Total: $6.30');
        expect(screen.queryByText(/ABCD-2345/)).not.toBeInTheDocument();
    });

    it('is dropped when the server refuses it, and the order is not placed', async () => {
        mockApi({
            [VALIDATE]: { code: 'ABCD-2345', percentage: 30 },
            'POST /api/orders/': reply(400, { discount_code: ['This code is not valid.'] }),
        });
        const { user } = renderCheckout();
        await apply(user);
        await screen.findByText('Subtotal');
        await user.click(finish());
        await user.click(screen.getByRole('button', { name: 'Place order' }));
        expect(await screen.findByText(/no longer valid/)).toBeVisible();
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Thank you!' })).not.toBeInTheDocument();
    });

    it('is not offered with an empty cart', () => {
        renderCheckout({});
        expect(screen.queryByRole('button', { name: 'Apply code' })).not.toBeInTheDocument();
    });
});

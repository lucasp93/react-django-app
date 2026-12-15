import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { MEMBER, makeCartItem, makePlacedOrder } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import type { User } from '../interfaces/Interfaces';
import { setToken } from '../auth/api';
import FinishOrderDialog from './FinishOrderDialog';

const ITEMS = [makeCartItem({ quantity: 2 }), makeCartItem({ photoId: 11, size: '8x10' })];
const URL = 'POST /api/orders/';

function renderDialog(account: User | null = null, items = ITEMS) {
    const onClose = jest.fn();
    const onPlaced = jest.fn();
    const view = renderApp(<FinishOrderDialog onClose={onClose} onPlaced={onPlaced} />, {
        auth: { user: account },
        cart: { items },
    });
    return { ...view, onClose, onPlaced };
}

async function fillIn(user: UserEvent) {
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Carla');
    await user.type(screen.getByRole('textbox', { name: 'Last name' }), 'Diaz');
    await user.type(screen.getByRole('textbox', { name: 'Phone number' }), '555 1234');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'carla@example.com');
}

const submit = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Place order' }));

describe('form', () => {
    it('starts empty for guests', () => {
        renderDialog();
        expect(screen.getByRole('dialog', { name: 'Your details' })).toBeVisible();
        for (const field of screen.getAllByRole('textbox')) expect(field).toHaveValue('');
    });

    it('is prefilled from the account', () => {
        renderDialog(MEMBER);
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Mia');
        expect(screen.getByRole('textbox', { name: 'Last name' })).toHaveValue('Member');
        expect(screen.getByRole('textbox', { name: 'Phone number' })).toHaveValue('555 0002');
        expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('member@example.com');
    });

    it.each([['Name', '150'], ['Last name', '150'], ['Phone number', '30']])('limits %s to %s characters', (name, limit) => {
        renderDialog();
        expect(screen.getByRole('textbox', { name })).toHaveAttribute('maxlength', limit);
    });

    it('requires every field', async () => {
        const { user } = renderDialog();
        for (const field of screen.getAllByRole('textbox')) expect(field).toBeRequired();
        await submit(user);
        expect(requests()).toHaveLength(0);
    });

    it('checks the email', async () => {
        const { user } = renderDialog();
        await fillIn(user);
        const email = screen.getByRole('textbox', { name: 'Email' });
        await user.clear(email);
        await user.type(email, 'not-an-email');
        await submit(user);
        expect(requests()).toHaveLength(0);
    });

    it('cannot order an empty cart', () => {
        renderDialog(MEMBER, []);
        expect(screen.getByRole('button', { name: 'Place order' })).toBeDisabled();
    });

    it('can be cancelled', async () => {
        const { user, onClose } = renderDialog();
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe('placing the order', () => {
    it('sends the details and the items, without prices', async () => {
        mockApi({ [URL]: reply(201, makePlacedOrder()) });
        const { user, onPlaced } = renderDialog();
        await fillIn(user);
        await submit(user);

        await waitFor(() => expect(onPlaced).toHaveBeenCalledWith(makePlacedOrder()));
        const request = lastRequest('POST');
        expect(request.headers.get('Content-Type')).toBe('application/json');
        expect(request.body).toEqual({
            first_name: 'Carla',
            last_name: 'Diaz',
            phone: '555 1234',
            email: 'carla@example.com',
            items: [
                { photo: 10, size: '4x6', quantity: 2 },
                { photo: 11, size: '8x10', quantity: 1 },
            ],
        });
    });

    it('sends the session', async () => {
        setToken('abc');
        mockApi({ [URL]: reply(201, makePlacedOrder()) });
        const { user, onPlaced } = renderDialog(MEMBER);
        await submit(user);
        await waitFor(() => expect(onPlaced).toHaveBeenCalled());
        expect(lastRequest('POST').headers.get('Authorization')).toBe('Token abc');
    });

    it('empties the cart and reloads the profile', async () => {
        mockApi({ [URL]: reply(201, makePlacedOrder()) });
        const { user, cart, auth, onPlaced } = renderDialog(MEMBER);
        await submit(user);
        await waitFor(() => expect(onPlaced).toHaveBeenCalled());
        expect(cart.clear).toHaveBeenCalledTimes(1);
        expect(auth.refreshUser).toHaveBeenCalledTimes(1);
    });

    it('has no profile to reload for a guest', async () => {
        mockApi({ [URL]: reply(201, makePlacedOrder()) });
        const { user, auth, onPlaced } = renderDialog();
        await fillIn(user);
        await submit(user);
        await waitFor(() => expect(onPlaced).toHaveBeenCalled());
        expect(auth.refreshUser).not.toHaveBeenCalled();
    });

    it('cannot be sent twice or closed while sending', async () => {
        const order = deferred();
        mockApi({ [URL]: order.handler });
        const { user, onClose, onPlaced } = renderDialog(MEMBER);
        await submit(user);

        expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
        // Not user.keyboard: the disabled button has lost the focus.
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();

        order.resolve(makePlacedOrder());
        await waitFor(() => expect(onPlaced).toHaveBeenCalled());
    });
});

describe('errors', () => {
    it.each([
        ['an API error', reply(400, { phone: ['Too long.'] }), 'Phone: Too long.'],
        ['the hourly limit', reply(429, { detail: 'Request was throttled.' }), 'Request was throttled.'],
        ['an expired session', reply(401, { detail: 'Token has expired.' }), 'Your session has expired. Try again to order without an account, or log in first.'],
        ['a response that is not JSON', replyText(502), 'Something went wrong. Please try again.'],
        ['a network error', networkError, 'Could not reach the server. Please try again.'],
    ])('explains %s and keeps the cart', async (_, response, message) => {
        mockApi({ [URL]: response });
        const { user, cart, onPlaced } = renderDialog(MEMBER);
        await submit(user);
        expect(await screen.findByText(message)).toBeVisible();
        expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled();
        expect(cart.clear).not.toHaveBeenCalled();
        expect(onPlaced).not.toHaveBeenCalled();
    });

    it('removes photos that are no longer available', async () => {
        mockApi({ [URL]: reply(400, { detail: ['Gone.'], unavailable_photos: ['10', '11'] }) });
        const { user, cart } = renderDialog(MEMBER);
        await submit(user);
        expect(await screen.findByText(/no longer available and were removed from your cart/)).toBeVisible();
        expect(cart.removePhotos).toHaveBeenCalledWith([10, 11]);
        expect(cart.clear).not.toHaveBeenCalled();
    });

    it('forgets the error when trying again', async () => {
        mockApi({ [URL]: networkError });
        const { user, onPlaced } = renderDialog(MEMBER);
        await submit(user);
        await screen.findByRole('alert');
        mockApi({ [URL]: reply(201, makePlacedOrder()) });
        await submit(user);
        await waitFor(() => expect(onPlaced).toHaveBeenCalled());
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});

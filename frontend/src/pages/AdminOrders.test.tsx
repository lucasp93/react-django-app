import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { makeOrder } from '../../test/fixtures';
import { choose, renderApp } from '../../test/render';
import AdminOrders from './AdminOrders';

function search(filters: Partial<Record<'number' | 'first_name' | 'last_name' | 'email', string>> = {}) {
    return `/api/orders/?${new URLSearchParams({ number: '', first_name: '', last_name: '', email: '', ...filters })}`;
}

const BOB = makeOrder({ id: 13, number: 'ORD-13', first_name: 'Bob', email: 'bob@other.org' });

beforeEach(() => mockApi({ [`GET ${search()}`]: [makeOrder(), BOB] }));

it('lists the orders, with the client and the toolbar', async () => {
    renderApp(<AdminOrders />);
    expect(await screen.findByText('ORD-12')).toBeVisible();
    expect(screen.getByText('bob@other.org')).toBeVisible();
    expect(screen.getByRole('toolbar')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Orders');
});

it('says when nothing is found', async () => {
    mockApi({ [`GET ${search()}`]: [] });
    renderApp(<AdminOrders />);
    expect(await screen.findByText('No orders found')).toBeVisible();
});

describe('filters', () => {
    it.each([
        ['Order number', 'number', 'ORD-13'],
        ['Name', 'first_name', 'Bob'],
        ['Last name', 'last_name', 'Diaz'],
        ['Email', 'email', 'bob@other.org'],
    ])('%s searches by %s', async (label, param, value) => {
        mockApi({ [`GET ${search({ [param]: value })}`]: [BOB] });
        const { user } = renderApp(<AdminOrders />);
        await screen.findByText('ORD-12');
        const field = screen.getByRole('textbox', { name: label });
        await user.click(field);
        await user.paste(value);
        await waitFor(() => expect(screen.queryByText('ORD-12')).not.toBeInTheDocument());
        expect(await screen.findByText('ORD-13')).toBeVisible();
    });

    it('waits for a pause in typing', async () => {
        let searchedAt = 0;
        mockApi({
            [`GET ${search({ first_name: 'Bob' })}`]: () => {
                searchedAt = Date.now();
                return [BOB];
            },
        });
        renderApp(<AdminOrders />);
        await screen.findByText('ORD-12');
        const field = screen.getByRole('textbox', { name: 'Name' });
        // Typed without yielding, so that a slow machine cannot turn it into pauses.
        const typedAt = Date.now();
        for (const value of ['B', 'Bo', 'Bob']) fireEvent.change(field, { target: { value } });
        await waitFor(() => expect(screen.queryByText('ORD-12')).not.toBeInTheDocument());
        await screen.findByText('ORD-13');
        // One for the first load and one for the whole word. Intermediate searches have no mock.
        expect(requests('GET')).toHaveLength(2);
        // The pause is of 300 ms. A slow machine can only make it longer.
        expect(searchedAt - typedAt).toBeGreaterThanOrEqual(250);
    });

    it('can be cleared', async () => {
        mockApi({ [`GET ${search({ email: 'zzz' })}`]: [] });
        const { user } = renderApp(<AdminOrders />);
        await screen.findByText('ORD-12');
        const email = screen.getByRole('textbox', { name: 'Email' });
        await user.click(email);
        await user.paste('zzz');
        await screen.findByText('No orders found');
        await user.click(screen.getByRole('button', { name: 'Clear' }));
        expect(email).toHaveValue('');
        expect(await screen.findByText('ORD-12')).toBeVisible();
    });

    it('ignores the response of an older search', async () => {
        const slow = deferred();
        mockApi({ [`GET ${search({ email: 'a' })}`]: slow.handler, [`GET ${search({ email: 'ab' })}`]: [BOB] });
        const { user } = renderApp(<AdminOrders />);
        await screen.findByText('ORD-12');
        const email = screen.getByRole('textbox', { name: 'Email' });
        await user.type(email, 'a');
        await waitFor(() => expect(requests('GET', search({ email: 'a' }))).toHaveLength(1));
        await user.type(email, 'b');
        await waitFor(() => expect(screen.queryByText('ORD-12')).not.toBeInTheDocument());
        await act(async () => {
            slow.resolve([makeOrder({ id: 99, number: 'ORD-99' })]);
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(screen.queryByText('ORD-99')).not.toBeInTheDocument();
        expect(await screen.findByText('ORD-13')).toBeVisible();
    });
});

it.each([
    ['the API message', reply(403, { detail: 'Forbidden.' }), 'Forbidden.'],
    ['a default message', replyText(500), 'Could not load the orders.'],
    ['a network error', networkError, 'Could not load the orders.'],
])('shows %s when loading fails', async (_, response, message) => {
    mockApi({ [`GET ${search()}`]: response });
    renderApp(<AdminOrders />);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
});

describe('changing the status', () => {
    async function complete() {
        const view = renderApp(<AdminOrders />);
        await screen.findByText('ORD-12');
        await choose(view.user, /Status of ORD-12/, 'Completed');
    }

    it('saves only the status and updates that order', async () => {
        mockApi({ 'PATCH /api/orders/12/': makeOrder({ status: 'completed' }) });
        await complete();
        await waitFor(() => expect(screen.getByRole('combobox', { name: /Status of ORD-12/ })).toHaveTextContent('Completed'));
        expect(screen.getByRole('combobox', { name: /Status of ORD-13/ })).toHaveTextContent('Pending');
        const request = lastRequest('PATCH');
        expect(request.body).toEqual({ status: 'completed' });
        expect(request.headers.get('Content-Type')).toBe('application/json');
    });

    it.each([
        ['the API message', reply(400, { status: ['Invalid.'] }), 'Status: Invalid.'],
        ['a default message', replyText(500), 'Could not update ORD-12.'],
        ['a network error', networkError, 'Could not reach the server. Please try again.'],
    ])('keeps the old one and shows %s', async (_, response, message) => {
        mockApi({ 'PATCH /api/orders/12/': response });
        await complete();
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(screen.getByRole('combobox', { name: /Status of ORD-12/ })).toHaveTextContent('Pending');
    });
});

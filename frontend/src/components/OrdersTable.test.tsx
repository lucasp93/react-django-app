import type { ComponentProps } from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { makeOrder, makeOrderItem } from '../../test/fixtures';
import { choose, renderApp } from '../../test/render';
import OrdersTable from './OrdersTable';

const ORDER = makeOrder({
    total: '21.00',
    items: [
        makeOrderItem(),
        makeOrderItem({ id: 101, photo_name: 'Forest', size: '8x10', unit_price: '12.00', quantity: 1, subtotal: '12.00' }),
    ],
});

function renderTable(props: Partial<ComponentProps<typeof OrdersTable>> = {}) {
    return renderApp(<OrdersTable orders={[ORDER]} loading={false} emptyMessage="No orders" {...props} />);
}

const orderNumbers = () => screen.getAllByText(/^ORD-\d+$/).map((cell) => cell.textContent);

it('shows the number, date, status, photos and total', async () => {
    renderTable();
    const row = within((await screen.findByText('ORD-12')).closest<HTMLElement>('[role="row"]')!);
    // dd/mm/yyyy hh:mm:00. The tests run in UTC.
    expect(row.getByText('15/03/2026 12:00:00')).toBeVisible();
    expect(row.getByText('Pending')).toBeVisible();
    expect(row.getByText('4')).toBeVisible();
    expect(row.getByText('$21.00')).toBeVisible();
});

it('formats the date with the time, to the minute', async () => {
    renderTable({ orders: [makeOrder({ created_at: '2026-01-05T09:07:42Z' })] });
    expect(await screen.findByText('05/01/2026 09:07:00')).toBeVisible();
});

it('shows the discount code before the status, empty when there was none', async () => {
    renderTable({ orders: [makeOrder({ discount_code: 'ABCD-2345' }), makeOrder({ id: 13, number: 'ORD-13' })] });
    const headers = (await screen.findAllByRole('columnheader')).map((header) => header.textContent);
    expect(headers.indexOf('Discount code')).toBe(headers.indexOf('Status') - 1);
    expect(within((await screen.findByText('ORD-12')).closest<HTMLElement>('[role="row"]')!).getByText('ABCD-2345')).toBeVisible();
    expect(within(screen.getByText('ORD-13').closest<HTMLElement>('[role="row"]')!).queryByText('ABCD-2345')).not.toBeInTheDocument();
});

it('says when it is empty', async () => {
    renderTable({ orders: [] });
    expect(await screen.findByText('No orders')).toBeVisible();
});

it('does not say it is empty while loading', () => {
    renderTable({ orders: [], loading: true });
    expect(screen.queryByText('No orders')).not.toBeInTheDocument();
});

it('hides who placed the order by default', async () => {
    renderTable();
    await screen.findByText('ORD-12');
    expect(screen.queryByRole('columnheader', { name: /Email/ })).not.toBeInTheDocument();
    expect(screen.queryByText('carla@example.com')).not.toBeInTheDocument();
});

it('can show who placed the order', async () => {
    renderTable({ showClient: true });
    for (const text of ['Carla', 'Diaz', 'carla@example.com', '555 1234']) {
        expect(await screen.findByText(text)).toBeVisible();
    }
});

it.each([true, false])('shows the toolbar only when asked (%s)', async (showToolbar) => {
    renderTable({ showToolbar });
    await screen.findByText('ORD-12');
    expect(screen.queryAllByRole('toolbar')).toHaveLength(showToolbar ? 1 : 0);
});

it('sorts order numbers as numbers', async () => {
    const orders = [10, 2, 100].map((id) => makeOrder({ id, number: `ORD-${id}` }));
    const { user } = renderTable({ orders });
    await screen.findByText('ORD-10');
    await user.click(within(screen.getByRole('columnheader', { name: 'Order' })).getByText('Order'));
    await waitFor(() => expect(orderNumbers()).toEqual(['ORD-2', 'ORD-10', 'ORD-100']));
});

it('shows ten orders per page', async () => {
    renderTable({ orders: Array.from({ length: 12 }, (_, id) => makeOrder({ id, number: `ORD-${id}` })) });
    await screen.findByText('ORD-0');
    expect(orderNumbers()).toHaveLength(10);
});

describe('status', () => {
    it.each([
        ['pending', 'Pending'],
        ['completed', 'Completed'],
        ['cancelled', 'Cancelled'],
    ] as const)('shows %s as %s', async (status, label) => {
        renderTable({ orders: [makeOrder({ status })] });
        expect(await screen.findByText(label)).toBeVisible();
    });

    it('is read-only by default', async () => {
        renderTable();
        await screen.findByText('Pending');
        expect(screen.queryByRole('combobox', { name: /Status of/ })).not.toBeInTheDocument();
    });

    it('keeps the arrow keys for its options', async () => {
        renderTable({ onStatusChange: jest.fn() });
        const select = await screen.findByRole('combobox', { name: /Status of ORD-12/ });
        const reachedTheTable = jest.fn();
        document.addEventListener('keydown', reachedTheTable);
        fireEvent.keyDown(select, { key: 'ArrowRight' });
        document.removeEventListener('keydown', reachedTheTable);
        expect(reachedTheTable).not.toHaveBeenCalled();
    });

    it('can be changed', async () => {
        const onStatusChange = jest.fn();
        const { user } = renderTable({ onStatusChange });
        await screen.findByText('ORD-12');
        await choose(user, /Status of ORD-12/, 'Completed');
        expect(onStatusChange).toHaveBeenCalledWith(ORDER, 'completed');
    });
});

describe('details', () => {
    it('lists the discount between the photos and the total', async () => {
        const discounted = makeOrder({ ...ORDER, subtotal: '21.00', discount_code: 'ABCD-2345', discount_percent: 30, discount_amount: '6.30', total: '14.70' });
        const view = renderTable({ orders: [discounted] });
        await view.user.click(await screen.findByRole('button', { name: 'View ORD-12' }));
        const dialog = within(await screen.findByRole('dialog', { name: 'ORD-12' }));
        expect(dialog.getByText('Subtotal').nextSibling).toHaveTextContent('$21.00');
        expect(dialog.getByText('Discount (30%)').nextSibling).toHaveTextContent('−$6.30');
        expect(dialog.getByText('Total').nextSibling).toHaveTextContent('$14.70');
        // The code is in the table, not in the details.
        expect(dialog.queryByText(/ABCD-2345/)).not.toBeInTheDocument();
    });

    it('lists no discount when there was none', async () => {
        const view = renderTable();
        await view.user.click(await screen.findByRole('button', { name: 'View ORD-12' }));
        expect(within(await screen.findByRole('dialog')).queryByText('Subtotal')).not.toBeInTheDocument();
    });

    async function openDetails() {
        const view = renderTable();
        await view.user.click(await screen.findByRole('button', { name: 'View ORD-12' }));
        return { ...view, dialog: within(await screen.findByRole('dialog', { name: 'ORD-12' })) };
    }

    it('shows the client, the photos and the total', async () => {
        const { dialog } = await openDetails();
        for (const text of [
            'Carla Diaz',
            'carla@example.com · 555 1234',
            'Pending',
            'Beach',
            '4 × 6 in · 3 × $3.00',
            '$9.00',
            'Forest',
            '8 × 10 in · 1 × $12.00',
            '$12.00',
            '$21.00',
        ]) {
            expect(dialog.getByText(text)).toBeVisible();
        }
    });

    it('closes', async () => {
        const { user, dialog } = await openDetails();
        await user.click(dialog.getByRole('button', { name: 'Close' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
});

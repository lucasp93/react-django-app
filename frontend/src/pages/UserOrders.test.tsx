import { screen } from '@testing-library/react';
import { lastRequest, mockApi, networkError, reply, replyText } from '../../test/api';
import { makeOrder } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import UserOrders from './UserOrders';

const URL = 'GET /api/orders/mine/';

it('lists the orders of the user', async () => {
    setToken('abc');
    mockApi({ [URL]: [makeOrder()] });
    renderApp(<UserOrders />);
    expect(await screen.findByText('ORD-12')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My orders');
    expect(lastRequest('GET').headers.get('Authorization')).toBe('Token abc');
});

it('has no client columns, status editor or toolbar', async () => {
    mockApi({ [URL]: [makeOrder()] });
    renderApp(<UserOrders />);
    await screen.findByText('ORD-12');
    expect(screen.queryByText('carla@example.com')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Status of/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
});

it('opens the details', async () => {
    mockApi({ [URL]: [makeOrder()] });
    const { user } = renderApp(<UserOrders />);
    await user.click(await screen.findByRole('button', { name: 'View ORD-12' }));
    expect(screen.getByRole('dialog', { name: 'ORD-12' })).toBeVisible();
});

it('says when there are none', async () => {
    mockApi({ [URL]: [] });
    renderApp(<UserOrders />);
    expect(await screen.findByText('You have no orders yet')).toBeVisible();
});

it.each([
    ['the API message', reply(401, { detail: 'Token has expired.' }), 'Token has expired.'],
    ['a default message', replyText(500), 'Could not load your orders.'],
    ['a network error', networkError, 'Could not load your orders.'],
])('shows %s instead of the table', async (_, response, message) => {
    mockApi({ [URL]: response });
    renderApp(<UserOrders />);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
});

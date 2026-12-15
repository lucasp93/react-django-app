import { screen, waitFor } from '@testing-library/react';
import { lastRequest, mockApi, reply, requests } from '../../test/api';
import { choose, renderApp } from '../../test/render';
import AdminUsers from './AdminUsers';

const USER = {
    id: 3,
    username: 'eddie',
    email: 'eddie@example.com',
    role: 'editor',
    first_name: 'Ed',
    last_name: 'Ward',
    phone: '555',
    date_joined: '2026-03-15T12:00:00Z',
};

beforeEach(() => mockApi({ 'GET /api/users/': [USER] }));

it('lists the users', async () => {
    renderApp(<AdminUsers />);
    for (const text of ['eddie', 'eddie@example.com', 'Ed', 'Ward', 'editor']) {
        expect(await screen.findByText(text)).toBeVisible();
    }
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Users');
});

it('creates a user', async () => {
    mockApi({ 'POST /api/users/': reply(201, {}) });
    const { user } = renderApp(<AdminUsers />);
    await screen.findByText('eddie');
    await user.type(screen.getByRole('textbox', { name: 'Username' }), 'newbie');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'newbie@example.com');
    await choose(user, /Role/, 'Admin');
    await user.type(screen.getByLabelText(/^Password/), 'a-long-secret');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(requests('GET')).toHaveLength(2));
    expect(lastRequest('POST').body).toEqual({
        username: 'newbie',
        email: 'newbie@example.com',
        role: 'admin',
        first_name: '',
        last_name: '',
        phone: '',
        password: 'a-long-secret',
    });
});

it('edits a user without changing the password', async () => {
    mockApi({ 'PUT /api/users/3/': {} });
    const { user } = renderApp(<AdminUsers />);
    await user.click(await screen.findByRole('button', { name: 'Edit user 3' }));
    await choose(user, /Role/, 'User');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(requests('GET')).toHaveLength(2));
    expect(lastRequest('PUT').body).toEqual({
        username: 'eddie',
        email: 'eddie@example.com',
        role: 'user',
        first_name: 'Ed',
        last_name: 'Ward',
        phone: '555',
    });
});

it('deletes a user after asking', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
    mockApi({ 'DELETE /api/users/3/': reply(204) });
    const { user } = renderApp(<AdminUsers />);
    await user.click(await screen.findByRole('button', { name: 'Delete user 3' }));
    await waitFor(() => expect(requests('GET')).toHaveLength(2));
    expect(confirm).toHaveBeenCalledWith('Are you sure you want to delete this user?');
});

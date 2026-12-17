import { type ComponentProps, useState } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { deferred, lastRequest, mockApi, networkError, reply, replyText } from '../../test/api';
import { choose, renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import ResourceForm from './ResourceForm';
import type { FieldConfig } from '../interfaces/Interfaces';

const FIELDS: FieldConfig[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'link', label: 'Link', type: 'url' },
    { name: 'kind', label: 'Kind', type: 'select', required: true, options: [{ value: '1', label: 'One' }, { value: '2', label: 'Two' }] },
    { name: 'active', label: 'Active', type: 'checkbox' },
    { name: 'password', label: 'Password', type: 'password', required: true },
];
const ITEM = { id: 7, name: 'Seven', email: 'seven@example.com', link: null, kind: 2, active: true, password: 'never shown' };
const EMPTY = { name: '', email: '', link: '', kind: '', active: false, password: '' };

type Props = Partial<ComponentProps<typeof ResourceForm>>;

function renderForm(props: Props = {}) {
    const onSaved = jest.fn();

    // The parent owns the error message.
    function Parent() {
        const [error, setError] = useState(props.error ?? '');
        return (
            <ResourceForm
                title="New thing"
                endpoint="/api/things/"
                fields={FIELDS}
                onSaved={onSaved}
                {...props}
                error={error}
                onError={setError}
            />
        );
    }
    return { onSaved, ...renderApp(<Parent />) };
}

const save = () => screen.getByRole('button', { name: 'Save' });
const password = (label: RegExp | string = /^Password/) => screen.getByLabelText(label);

describe('fields', () => {
    it('renders each type', () => {
        renderForm();
        expect(screen.getByRole('heading', { name: 'New thing' })).toBeVisible();
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('type', 'text');
        expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('type', 'email');
        expect(screen.getByRole('textbox', { name: 'Link' })).toHaveAttribute('type', 'url');
        expect(screen.getByRole('combobox', { name: /Kind/ })).toBeVisible();
        expect(screen.getByRole('checkbox', { name: 'Active' })).not.toBeChecked();
        expect(password()).toHaveAttribute('type', 'password');
    });

    it('marks the required ones', () => {
        renderForm();
        expect(screen.getByRole('textbox', { name: 'Name' })).toBeRequired();
        expect(screen.getByRole('textbox', { name: 'Email' })).not.toBeRequired();
        expect(password()).toBeRequired();
    });

    it('uses the starting values', () => {
        renderForm({ initialValues: { name: 'Start', kind: '1', active: true } });
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Start');
        expect(screen.getByRole('combobox', { name: /Kind/ })).toHaveTextContent('One');
        expect(screen.getByRole('checkbox', { name: 'Active' })).toBeChecked();
    });

    it('loads the record being edited, except the password', () => {
        renderForm({ item: ITEM });
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Seven');
        expect(screen.getByRole('textbox', { name: 'Link' })).toHaveValue('');
        expect(screen.getByRole('combobox', { name: /Kind/ })).toHaveTextContent('Two');
        expect(screen.getByRole('checkbox', { name: 'Active' })).toBeChecked();
        const field = password('New password (optional)');
        expect(field).toHaveValue('');
        expect(field).not.toBeRequired();
    });

    it('leaves an unknown option blank', () => {
        renderForm({ item: { ...ITEM, kind: 99 } });
        expect(screen.getByRole('combobox', { name: /Kind/ })).not.toHaveTextContent(/One|Two|99/);
    });

    it('can lock fields', () => {
        renderForm({ lockedFields: ['name', 'kind', 'active'] });
        expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled();
        expect(screen.getByRole('combobox', { name: /Kind/ })).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('checkbox', { name: 'Active' })).toBeDisabled();
        expect(screen.getByRole('textbox', { name: 'Email' })).toBeEnabled();
    });
});

describe('password visibility', () => {
    it('can show it on a new record', async () => {
        const { user, onSaved } = renderForm();
        await user.type(password(), 'typed');
        await user.click(screen.getByRole('button', { name: 'Show password' }));
        expect(password()).toHaveAttribute('type', 'text');
        expect(password()).toHaveValue('typed');
        expect(onSaved).not.toHaveBeenCalled();
    });

    it('can show a new password when editing', async () => {
        const { user } = renderForm({ item: ITEM });
        await user.click(screen.getByRole('button', { name: 'Show new password' }));
        expect(password('New password (optional)')).toHaveAttribute('type', 'text');
    });

    it('is only for passwords', () => {
        renderForm();
        expect(screen.getAllByRole('button', { name: /^Show / })).toHaveLength(1);
    });
});

describe('creating', () => {
    it('posts every value', async () => {
        setToken('abc');
        mockApi({ 'POST /api/things/': reply(201, {}) });
        const { user, onSaved } = renderForm();
        await user.type(screen.getByRole('textbox', { name: 'Name' }), 'New');
        await user.type(screen.getByRole('textbox', { name: 'Email' }), 'new@example.com');
        await choose(user, /Kind/, 'Two');
        await user.click(screen.getByRole('checkbox', { name: 'Active' }));
        await user.type(password(), 'secret');
        await user.click(save());

        await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
        const request = lastRequest('POST');
        expect(request.body).toEqual({ ...EMPTY, name: 'New', email: 'new@example.com', kind: '2', active: true, password: 'secret' });
        expect(request.headers.get('Content-Type')).toBe('application/json');
        expect(request.headers.get('Authorization')).toBe('Token abc');
    });

    it('sends locked values', async () => {
        mockApi({ 'POST /api/things/': reply(201, {}) });
        const { user, onSaved } = renderForm({ initialValues: { kind: '1' }, lockedFields: ['kind'] });
        await user.click(save());
        await waitFor(() => expect(onSaved).toHaveBeenCalled());
        expect(lastRequest('POST').body).toEqual({ ...EMPTY, kind: '1' });
    });

    it('leaves the validation to the API', async () => {
        mockApi({ 'POST /api/things/': reply(400, { name: ['This field may not be blank.'] }) });
        const { user, onSaved } = renderForm();
        await user.click(save());
        expect(await screen.findByRole('alert')).toHaveTextContent('Name: This field may not be blank.');
        expect(onSaved).not.toHaveBeenCalled();
    });
});

describe('editing', () => {
    it('puts the record without an empty password', async () => {
        mockApi({ 'PUT /api/things/7/': {} });
        const { user, onSaved } = renderForm({ item: ITEM });
        const name = screen.getByRole('textbox', { name: 'Name' });
        await user.clear(name);
        await user.type(name, 'Changed');
        await user.click(save());
        await waitFor(() => expect(onSaved).toHaveBeenCalled());
        expect(lastRequest('PUT').body).toEqual({ name: 'Changed', email: ITEM.email, link: '', kind: '2', active: true });
    });

    it('sends a new password', async () => {
        mockApi({ 'PUT /api/things/7/': {} });
        const { user, onSaved } = renderForm({ item: ITEM });
        await user.type(password('New password (optional)'), 'changed');
        await user.click(save());
        await waitFor(() => expect(onSaved).toHaveBeenCalled());
        expect(lastRequest('PUT').body).toMatchObject({ password: 'changed' });
    });
});

describe('errors', () => {
    it('shows the one of the parent', () => {
        renderForm({ error: 'Something from the parent' });
        expect(screen.getByRole('alert')).toHaveTextContent('Something from the parent');
    });

    it.each([
        ['a response that is not JSON', replyText(500), 'Something went wrong. Please try again.'],
        ['a network error', networkError, 'Could not reach the server. Please try again.'],
    ])('explains %s', async (_, response, message) => {
        mockApi({ 'POST /api/things/': response });
        const { user, onSaved } = renderForm();
        await user.click(save());
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(save()).toBeEnabled();
        expect(onSaved).not.toHaveBeenCalled();
    });

    it('clears the error when trying again', async () => {
        mockApi({ 'POST /api/things/': reply(201, {}) });
        const { user, onSaved } = renderForm({ error: 'Old error' });
        await user.click(save());
        await waitFor(() => expect(onSaved).toHaveBeenCalled());
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});

describe('buttons', () => {
    it('only shows Save by default', () => {
        renderForm();
        expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    });

    it.each([['Cancel', 'onCancel'], ['Delete', 'onDelete']] as const)('%s calls %s', async (name, prop) => {
        const handler = jest.fn();
        const { user } = renderForm({ [prop]: handler });
        await user.click(screen.getByRole('button', { name }));
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('are disabled while saving', async () => {
        const saved = deferred();
        mockApi({ 'POST /api/things/': saved.handler });
        const { user, onSaved } = renderForm({ onCancel: jest.fn(), onDelete: jest.fn() });
        await user.click(save());
        for (const name of ['Saving...', 'Cancel', 'Delete']) expect(screen.getByRole('button', { name })).toBeDisabled();
        saved.resolve({});
        await waitFor(() => expect(onSaved).toHaveBeenCalled());
    });
});

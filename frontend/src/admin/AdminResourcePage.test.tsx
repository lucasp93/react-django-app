import type { ComponentProps } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { renderApp } from '../../test/render';
import { setToken } from '../auth/api';
import AdminResourcePage from './AdminResourcePage';

const LIST = 'GET /api/things/';
const ONE = { id: 1, name: 'First' };
const TWO = { id: 2, name: 'Second' };

function renderPage(props: Partial<ComponentProps<typeof AdminResourcePage>> = {}) {
    return renderApp(
        <AdminResourcePage
            title="Things"
            noun="thing"
            endpoint="/api/things/"
            fields={[{ name: 'name', label: 'Name', required: true }]}
            columns={[{ field: 'name', headerName: 'Name', width: 200 }]}
            {...props}
        />,
    );
}

const nameField = () => screen.getByRole('textbox', { name: 'Name' });
const listLoads = () => requests('GET', '/api/things/').length;

beforeEach(() => mockApi({ [LIST]: [ONE, TWO] }));

describe('list', () => {
    it('shows the records and a form for a new one', async () => {
        renderPage();
        expect(await screen.findByText('First')).toBeVisible();
        expect(screen.getByText('Second')).toBeVisible();
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Things');
        expect(screen.getByRole('heading', { name: 'New thing' })).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    });

    it('sends the session', async () => {
        setToken('abc');
        renderPage();
        await screen.findByText('First');
        expect(lastRequest('GET').headers.get('Authorization')).toBe('Token abc');
    });

    it.each([
        ['the API message', reply(403, { detail: 'Forbidden.' }), 'Forbidden.'],
        ['a default message', replyText(500), 'Could not load the thing list.'],
        ['a network error', networkError, 'Could not load the thing list.'],
    ])('shows %s when it fails', async (_, response, message) => {
        mockApi({ [LIST]: response });
        renderPage();
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
    });

    it('shows errors of the data it depends on', async () => {
        renderPage({ loadError: 'No albums' });
        await screen.findByText('First');
        expect(screen.getByRole('alert')).toHaveTextContent('No albums');
    });
});

it('creates a record, then empties the form and reloads the list', async () => {
    const { user } = renderPage();
    await screen.findByText('First');
    await user.type(nameField(), 'Third');
    mockApi({ 'POST /api/things/': reply(201, {}), [LIST]: [ONE, TWO, { id: 3, name: 'Third' }] });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(nameField()).toHaveValue(''));
    expect(await screen.findByText('Third')).toBeVisible();
    expect(lastRequest('POST').body).toEqual({ name: 'Third' });
    expect(listLoads()).toBe(2);
});

describe('editing', () => {
    async function startEditing() {
        const view = renderPage();
        await view.user.click(await screen.findByRole('button', { name: 'Edit thing 2' }));
        return view;
    }

    it('loads the record in the form and scrolls up to it', async () => {
        await startEditing();
        expect(screen.getByRole('heading', { name: 'Edit thing #2' })).toBeVisible();
        expect(nameField()).toHaveValue('Second');
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    it('switches to another record', async () => {
        const { user } = await startEditing();
        await user.click(screen.getByRole('button', { name: 'Edit thing 1' }));
        expect(nameField()).toHaveValue('First');
    });

    it('saves the changes and goes back to a new record', async () => {
        const { user } = await startEditing();
        await user.type(nameField(), '!');
        mockApi({ 'PUT /api/things/2/': {}, [LIST]: [ONE, { id: 2, name: 'Second!' }] });
        await user.click(screen.getByRole('button', { name: 'Save' }));
        expect(await screen.findByText('Second!')).toBeVisible();
        expect(screen.getByRole('heading', { name: 'New thing' })).toBeVisible();
        expect(lastRequest('PUT').body).toEqual({ name: 'Second!' });
    });

    it('can be cancelled', async () => {
        const { user } = await startEditing();
        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(screen.getByRole('heading', { name: 'New thing' })).toBeVisible();
        expect(nameField()).toHaveValue('');
        await waitFor(() => expect(listLoads()).toBe(2));
        expect(await screen.findByText('First')).toBeVisible();
    });

    it('can delete the record', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = await startEditing();
        mockApi({ 'DELETE /api/things/2/': reply(204), [LIST]: [ONE] });
        await user.click(screen.getByRole('button', { name: 'Delete' }));
        await waitFor(() => expect(screen.queryByText('Second')).not.toBeInTheDocument());
        expect(screen.getByRole('heading', { name: 'New thing' })).toBeVisible();
    });
});

describe('deleting', () => {
    it('asks first', async () => {
        const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
        const { user } = renderPage();
        await user.click(await screen.findByRole('button', { name: 'Delete thing 1' }));
        expect(confirm).toHaveBeenCalledWith('Are you sure you want to delete this thing?');
        expect(requests('DELETE')).toHaveLength(0);
        expect(screen.getByText('First')).toBeVisible();
    });

    it('adds the warning to the question', async () => {
        const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
        const { user } = renderPage({ deleteWarning: 'Its parts go too.' });
        await user.click(await screen.findByRole('button', { name: 'Delete thing 1' }));
        expect(confirm).toHaveBeenCalledWith('Are you sure you want to delete this thing? Its parts go too.');
    });

    it('deletes and reloads', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = renderPage();
        const button = await screen.findByRole('button', { name: 'Delete thing 1' });
        mockApi({ 'DELETE /api/things/1/': reply(204), [LIST]: [TWO] });
        await user.click(button);
        await waitFor(() => expect(screen.queryByText('First')).not.toBeInTheDocument());
        expect(requests('DELETE', '/api/things/1/')).toHaveLength(1);
    });

    it.each([
        ['the API message', reply(403, { detail: 'Forbidden.' }), 'Forbidden.'],
        ['a default message', replyText(500), 'Could not delete this thing.'],
        ['a network error', networkError, 'Could not reach the server. Please try again.'],
    ])('keeps the record and shows %s when it fails', async (_, response, message) => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        mockApi({ 'DELETE /api/things/1/': response });
        const { user } = renderPage();
        await user.click(await screen.findByRole('button', { name: 'Delete thing 1' }));
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(screen.getByText('First')).toBeVisible();
    });

    it('keeps what is being edited when another record is deleted', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = renderPage();
        await user.click(await screen.findByRole('button', { name: 'Edit thing 2' }));
        await user.type(nameField(), ' unsaved');
        mockApi({ 'DELETE /api/things/1/': reply(204), [LIST]: [TWO] });
        await user.click(screen.getByRole('button', { name: 'Delete thing 1' }));
        await waitFor(() => expect(screen.queryByText('First')).not.toBeInTheDocument());
        expect(nameField()).toHaveValue('Second unsaved');
        expect(screen.getByRole('heading', { name: 'Edit thing #2' })).toBeVisible();
    });

    it('keeps a new record being typed', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = renderPage();
        await screen.findByText('First');
        await user.type(nameField(), 'Draft');
        mockApi({ 'DELETE /api/things/1/': reply(204), [LIST]: [TWO] });
        await user.click(screen.getByRole('button', { name: 'Delete thing 1' }));
        await waitFor(() => expect(screen.queryByText('First')).not.toBeInTheDocument());
        expect(nameField()).toHaveValue('Draft');
    });

    it('empties the form when its record is deleted from the list', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = renderPage();
        await user.click(await screen.findByRole('button', { name: 'Edit thing 1' }));
        mockApi({ 'DELETE /api/things/1/': reply(204), [LIST]: [TWO] });
        await user.click(screen.getByRole('button', { name: 'Delete thing 1' }));
        await waitFor(() => expect(nameField()).toHaveValue(''));
        expect(screen.getByRole('heading', { name: 'New thing' })).toBeVisible();
        await waitFor(() => expect(screen.queryByText('First')).not.toBeInTheDocument());
    });

    it('follows what is being edited when the response arrives', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = renderPage();
        await user.click(await screen.findByRole('button', { name: 'Edit thing 1' }));
        const deleted = deferred();
        mockApi({ 'DELETE /api/things/1/': deleted.handler, [LIST]: [TWO] });
        await user.click(screen.getByRole('button', { name: 'Delete thing 1' }));
        await user.click(screen.getByRole('button', { name: 'Edit thing 2' }));
        deleted.resolve(new Response(null, { status: 204 }));
        await waitFor(() => expect(screen.queryByText('First')).not.toBeInTheDocument());
        expect(nameField()).toHaveValue('Second');
    });
});

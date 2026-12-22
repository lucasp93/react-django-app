import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { lastRequest, mockApi, networkError, reply, requests } from '../../test/api';
import { makeDiscountCode } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import AdminDiscounts from './AdminDiscounts';

const NONE = { code: '', status: '', username: '', percentage: '', order: '' };
/** The list is asked for with only the filters that have a value. */
const LIST = (filters: Record<string, string> = {}) =>
    `GET /api/discount-codes/?${new URLSearchParams(Object.entries({ ...NONE, ...filters }).filter(([, value]) => value))}`;

const UNUSED = makeDiscountCode();
const USED_BY_MIA = makeDiscountCode({ id: 2, code: 'USED-MIA2', status: 'used', username: 'mia', order: 'ORD-7', order_id: 7, uses_left: 0, percentage: 10 });
const USED_BY_GUEST = makeDiscountCode({ id: 3, code: 'GUES-T234', status: 'used', username: null, order: 'ORD-8', order_id: 8, uses_left: 0 });
const COMMUNITY = makeDiscountCode({ id: 4, code: 'COMM-UNI2', max_uses: 50, uses_left: 48, username: 'ana', order: 'ORD-9', order_id: 9 });

beforeEach(() => mockApi({ [LIST()]: [UNUSED, USED_BY_MIA, USED_BY_GUEST, COMMUNITY] }));

const row = async (code: string) => within((await screen.findByText(code)).closest<HTMLElement>('[role="row"]')!);

describe('table', () => {
    it('shows code, status, username, percentage, order and the counter of uses', async () => {
        renderApp(<AdminDiscounts />);
        const mia = await row('USED-MIA2');
        for (const text of ['Used', 'mia', '10%', 'ORD-7']) expect(mia.getByText(text)).toBeVisible();
        const community = await row('COMM-UNI2');
        expect(community.getByText('48')).toBeVisible();
        expect(community.getByText('50')).toBeVisible();
        expect((await row('ABCD-2345')).getByText('Unused')).toBeVisible();
    });

    it('calls the user of a used code without an account a guest, and leaves an unused code empty', async () => {
        renderApp(<AdminDiscounts />);
        expect((await row('GUES-T234')).getByText('Guest user')).toBeVisible();
        expect((await row('ABCD-2345')).queryByText('Guest user')).not.toBeInTheDocument();
    });

    it('says when there are no codes', async () => {
        mockApi({ [LIST()]: [] });
        renderApp(<AdminDiscounts />);
        expect(await screen.findByText('No codes found')).toBeVisible();
    });

    it('says when the codes cannot be loaded', async () => {
        mockApi({ [LIST()]: networkError });
        renderApp(<AdminDiscounts />);
        expect(await screen.findByText('Could not load the codes.')).toBeVisible();
    });

    it('downloads the table as CSV, without the actions', async () => {
        const blobs: Blob[] = [];
        Object.assign(URL, { createObjectURL: jest.fn((blob: Blob) => (blobs.push(blob), 'blob:csv')), revokeObjectURL: jest.fn() });
        jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeVisible();
        await user.click(screen.getByRole('button', { name: 'Download' }));
        await waitFor(() => expect(blobs).toHaveLength(1));
        // jsdom's Blob has no text().
        const csv = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.readAsText(blobs[0]);
        });
        const [header, ...rows] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
        expect(header).toBe('Code,Status,Username,Discount (%),Order,Uses left,Total uses,Valid until');
        expect(rows).toHaveLength(4);
        expect(rows[0]).toContain('ABCD-2345');
    });
});

describe('email', () => {
    it('shows on hover over the user of a code', async () => {
        mockApi({ [LIST()]: [{ ...USED_BY_MIA, email: 'mia@example.com' }] });
        const { user } = renderApp(<AdminDiscounts />);
        await user.hover(await screen.findByText('mia'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('mia@example.com');
    });
});

describe('filters', () => {
    it.each([
        ['Code', 'code', 'comm'],
        ['Username', 'username', 'mia'],
        ['Discount (%)', 'percentage', '10'],
        ['Order', 'order', 'ORD-7'],
    ])('%s searches by %s', async (label, param, value) => {
        mockApi({ [LIST({ [param]: value })]: [USED_BY_MIA] });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        // The create form has fields with the same names as some filters: these are in the search area.
        await user.type(within(screen.getByRole('search')).getByLabelText(label), value);
        await waitFor(() => expect(screen.queryByText('ABCD-2345')).not.toBeInTheDocument());
        expect(screen.getByText('USED-MIA2')).toBeVisible();
    });

    it('Status searches by used and unused', async () => {
        mockApi({ [LIST({ status: 'used' })]: [USED_BY_MIA] });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        await user.click(within(screen.getByRole('search')).getByRole('combobox', { name: 'Status' }));
        await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: 'Used' }));
        await waitFor(() => expect(screen.queryByText('ABCD-2345')).not.toBeInTheDocument());
    });

    it('filters only from the search area, not from the table', async () => {
        renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        expect(within(screen.getByRole('search')).queryByLabelText('Uses left')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /filter/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument();
        // The columns can still be chosen.
        expect(screen.getByRole('button', { name: 'Columns' })).toBeVisible();
    });

    it('Clear shows everything again', async () => {
        mockApi({ [LIST({ username: 'mia' })]: [USED_BY_MIA] });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        await user.type(within(screen.getByRole('search')).getByLabelText('Username'), 'mia');
        await waitFor(() => expect(screen.queryByText('ABCD-2345')).not.toBeInTheDocument());
        await user.click(screen.getByRole('button', { name: 'Clear' }));
        expect(await screen.findByText('ABCD-2345')).toBeVisible();
    });
});

describe('create', () => {
    const generate = (user: ReturnType<typeof renderApp>['user']) => user.click(screen.getByRole('button', { name: 'Generate' }));

    it('makes codes with the percentage, uses and quantity, and loads the list again', async () => {
        mockApi({ 'POST /api/discount-codes/': reply(201, [UNUSED, COMMUNITY, USED_BY_MIA]) });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        const form = within(screen.getByRole('form', { name: 'Create codes' }));
        // Required fields have an asterisk in their label.
        for (const [label, value] of [[/^Discount \(%\)/, '25'], [/^Uses/, '50'], [/^How many codes/, '3']] as const) {
            await user.clear(form.getByLabelText(label));
            await user.type(form.getByLabelText(label), value);
        }
        await generate(user);
        expect(await screen.findByText('3 codes created.')).toBeVisible();
        expect(lastRequest('POST', '/api/discount-codes/').body).toEqual({ percentage: 25, max_uses: 50, quantity: 3, expires_on: null });
        await waitFor(() => expect(requests('GET', LIST().slice(4))).toHaveLength(2));
    });

    it('can give the codes an expiration date', async () => {
        mockApi({ 'POST /api/discount-codes/': reply(201, [UNUSED]) });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        // user-event cannot type into date inputs in jsdom.
        fireEvent.change(screen.getByLabelText('Expiration date'), { target: { value: '2099-12-31' } });
        await generate(user);
        await screen.findByText('1 code created.');
        expect(lastRequest('POST', '/api/discount-codes/').body).toMatchObject({ expires_on: '2099-12-31' });
    });

    it('says when one code was made', async () => {
        mockApi({ 'POST /api/discount-codes/': reply(201, [UNUSED]) });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        await generate(user);
        expect(await screen.findByText('1 code created.')).toBeVisible();
    });

    it('shows what the server rejects', async () => {
        mockApi({ 'POST /api/discount-codes/': reply(400, { percentage: ['Ensure this value is less than or equal to 100.'] }) });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        await generate(user);
        expect(await screen.findByText(/Percentage: Ensure this value/)).toBeVisible();
    });
});

describe('edit', () => {
    it('changes the percentage and the uses', async () => {
        mockApi({ 'PATCH /api/discount-codes/4/': { ...COMMUNITY, percentage: 40 } });
        const { user } = renderApp(<AdminDiscounts />);
        await user.click(await screen.findByRole('button', { name: 'Edit COMM-UNI2' }));
        const dialog = within(await screen.findByRole('dialog', { name: 'Edit COMM-UNI2' }));
        await user.clear(dialog.getByLabelText(/^Discount \(%\)/));
        await user.type(dialog.getByLabelText(/^Discount \(%\)/), '40');
        await user.clear(dialog.getByLabelText(/^Uses left/));
        await user.type(dialog.getByLabelText(/^Uses left/), '10');
        await user.click(dialog.getByRole('button', { name: 'Save' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(lastRequest('PATCH', '/api/discount-codes/4/').body).toEqual({ percentage: 40, max_uses: 50, uses_left: 10 });
    });

    it('shows what the server rejects, and stays open', async () => {
        mockApi({ 'PATCH /api/discount-codes/4/': reply(400, { uses_left: ['Cannot be more than the total uses.'] }) });
        const { user } = renderApp(<AdminDiscounts />);
        await user.click(await screen.findByRole('button', { name: 'Edit COMM-UNI2' }));
        await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save' }));
        expect(await screen.findByText(/Cannot be more than the total uses/)).toBeVisible();
        expect(screen.getByRole('dialog')).toBeVisible();
    });
});

describe('delete', () => {
    it('asks first, then deletes', async () => {
        mockApi({ 'DELETE /api/discount-codes/1/': reply(204) });
        const { user } = renderApp(<AdminDiscounts />);
        await user.click(await screen.findByRole('button', { name: 'Delete ABCD-2345' }));
        const dialog = within(await screen.findByRole('dialog', { name: 'Delete ABCD-2345?' }));
        expect(requests('DELETE')).toHaveLength(0);
        await user.click(dialog.getByRole('button', { name: 'Delete' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(requests('DELETE')).toHaveLength(1);
    });

    it('can be cancelled', async () => {
        const { user } = renderApp(<AdminDiscounts />);
        await user.click(await screen.findByRole('button', { name: 'Delete ABCD-2345' }));
        await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(requests('DELETE')).toHaveLength(0);
    });
});

describe('expiration date', () => {
    it('shows until when a code is valid, or that it does not expire', async () => {
        mockApi({ [LIST()]: [UNUSED, makeDiscountCode({ id: 5, code: 'DATE-D234', expires_on: '2026-12-31' })] });
        renderApp(<AdminDiscounts />);
        expect((await row('DATE-D234')).getByText('12/31/2026')).toBeVisible();
        expect((await row('ABCD-2345')).getByText('No expiration')).toBeVisible();
    });
});

describe('send codes', () => {
    const RECIPIENTS = 'GET /api/discount-codes/recipients/';
    const USERS = [
        { id: 11, username: 'ana', email: 'ana@example.com' },
        { id: 12, username: 'mia', email: 'mia@example.com' },
    ];

    const open = async (user: ReturnType<typeof renderApp>['user']) => {
        await user.click(screen.getByRole('button', { name: 'Send codes' }));
        const dialog = within(await screen.findByRole('dialog', { name: 'Send codes by email' }));
        await dialog.findByText('Select all users (2)');
        return dialog;
    };

    const fill = async (user: ReturnType<typeof renderApp>['user'], dialog: ReturnType<typeof within>) => {
        await user.type(dialog.getByLabelText(/^Message/), 'Happy holidays!');
        // user-event cannot type into date inputs in jsdom.
        fireEvent.change(dialog.getByLabelText(/^Expiration date/), { target: { value: '2099-12-31' } });
    };

    const send = async (answer: unknown) => {
        mockApi({ [RECIPIENTS]: USERS, 'POST /api/discount-codes/send/': answer });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        const dialog = await open(user);
        await user.click(dialog.getByRole('checkbox', { name: 'Select all users (2)' }));
        await fill(user, dialog);
        await user.click(dialog.getByRole('button', { name: 'Send' }));
        return dialog;
    };

    it('sends to the chosen user, and loads the list again', async () => {
        mockApi({ [RECIPIENTS]: USERS, 'POST /api/discount-codes/send/': { sent: 1, failed: [] } });
        const { user } = renderApp(<AdminDiscounts />);
        await screen.findByText('ABCD-2345');
        const dialog = await open(user);
        expect(dialog.getByRole('button', { name: 'Send' })).toBeDisabled();
        await user.click(dialog.getByRole('combobox', { name: 'Users' }));
        await user.click(await screen.findByRole('option', { name: /mia@example.com/ }));
        await user.keyboard('{Escape}');
        await fill(user, dialog);
        await user.click(dialog.getByRole('button', { name: 'Send' }));
        expect(await screen.findByText('1 code sent.')).toBeVisible();
        expect(lastRequest('POST', '/api/discount-codes/send/').body).toEqual({
            users: [12], message: 'Happy holidays!', percentage: 10, expires_on: '2099-12-31',
        });
        await waitFor(() => expect(requests('GET', LIST().slice(4))).toHaveLength(2));
    });

    it('selects everybody, and says who did not get the email', async () => {
        await send({ sent: 1, failed: ['ana'] });
        expect(await screen.findByText('Could not send the email to: ana.')).toBeVisible();
        expect(lastRequest('POST', '/api/discount-codes/send/').body).toMatchObject({ users: [11, 12] });
    });

    it.each([
        ['no email could be sent', { sent: 0, failed: ['ana', 'mia'] }, 'No email could be sent. Please try again later.'],
        ['the server cannot reach the mail server', reply(502, { detail: 'No codes were created.' }), 'No codes were created.'],
    ])('stays open when %s', async (_, answer, message) => {
        const dialog = await send(answer);
        expect(await dialog.findByText(message)).toBeVisible();
    });

    it('says when the users cannot be loaded', async () => {
        mockApi({ [RECIPIENTS]: networkError });
        const { user } = renderApp(<AdminDiscounts />);
        await user.click(await screen.findByRole('button', { name: 'Send codes' }));
        expect(await screen.findByText('Could not load the users.')).toBeVisible();
    });
});

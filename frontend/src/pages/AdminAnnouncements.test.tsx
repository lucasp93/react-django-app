import { screen, waitFor, within } from '@testing-library/react';
import { lastRequest, mockApi, networkError, reply, requests } from '../../test/api';
import { makeDiscountCode } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import AdminAnnouncements from './AdminAnnouncements';

const URL = '/api/announcements/';
const SALE = { id: 1, type: 'discounts', text: 'Big sale', translation: 'Gran oferta', enabled: true };

beforeEach(() => mockApi({ [`GET ${URL}`]: [SALE] }));

const form = () => within(screen.getByRole('form', { name: /announcement/i }));

it('lists the announcements', async () => {
    renderApp(<AdminAnnouncements />);
    for (const text of ['Big sale', 'Gran oferta', 'Discounts']) {
        expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
    }
});

it('creates one with its type and translation, and loads the list again', async () => {
    mockApi({ [`POST ${URL}`]: reply(201, SALE) });
    const { user } = renderApp(<AdminAnnouncements />);
    await screen.findByText('Big sale');
    await user.click(form().getByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Partnership' }));
    await user.type(form().getByLabelText(/^Text \(English\)/), 'Work with us');
    await user.type(form().getByLabelText('Translation (Spanish)'), 'Trabaja con nosotros');
    await user.click(form().getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Announcement saved.')).toBeVisible();
    expect(lastRequest('POST', URL).body).toEqual({ type: 'partnership', text: 'Work with us', translation: 'Trabaja con nosotros' });
    await waitFor(() => expect(requests('GET', URL)).toHaveLength(2));
    expect(form().getByLabelText(/^Text \(English\)/)).toHaveValue('');
});

it('previews the text of each language', async () => {
    const { user } = renderApp(<AdminAnnouncements />);
    await user.click(await screen.findByRole('button', { name: 'Edit Big sale' }));
    const preview = within(screen.getByRole('region', { name: 'Preview' }));
    expect(preview.getByText('Big sale')).toBeVisible();
    await user.click(form().getByRole('button', { name: 'ESP' }));
    expect(preview.getByText('Gran oferta')).toBeVisible();
});

it('changes an announcement', async () => {
    mockApi({ [`PUT ${URL}1/`]: SALE });
    const { user } = renderApp(<AdminAnnouncements />);
    await user.click(await screen.findByRole('button', { name: 'Edit Big sale' }));
    await user.clear(form().getByLabelText('Translation (Spanish)'));
    await user.click(form().getByRole('button', { name: 'Save' }));
    await screen.findByText('Announcement saved.');
    expect(lastRequest('PUT', `${URL}1/`).body).toEqual({ type: 'discounts', text: 'Big sale', translation: '' });
});

it('asks before deleting', async () => {
    mockApi({ [`DELETE ${URL}1/`]: reply(204) });
    const { user } = renderApp(<AdminAnnouncements />);
    await user.click(await screen.findByRole('button', { name: 'Delete Big sale' }));
    expect(requests('DELETE')).toHaveLength(0);
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(requests('GET', URL)).toHaveLength(2));
});

it('shows what the server rejects', async () => {
    mockApi({ [`POST ${URL}`]: reply(400, { text: ['Too long.'] }) });
    const { user } = renderApp(<AdminAnnouncements />);
    await screen.findByText('Big sale');
    await user.type(form().getByLabelText(/^Text \(English\)/), 'x');
    await user.click(form().getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Too long/)).toBeVisible();
});

it('says when the announcements cannot be loaded', async () => {
    mockApi({ [`GET ${URL}`]: networkError });
    renderApp(<AdminAnnouncements />);
    expect(await screen.findByText('Could not load the announcements.')).toBeVisible();
});

it('enables the language toggle only with both texts, and previews the main text until then', async () => {
    const { user } = renderApp(<AdminAnnouncements />);
    await screen.findByText('Big sale');
    const preview = within(screen.getByRole('region', { name: 'Preview' }));
    expect(preview.getByText('Write a text to preview it.')).toBeVisible();
    await user.type(form().getByLabelText(/^Text \(English\)/), 'Hello');
    expect(preview.getByText('Hello')).toBeVisible();
    for (const name of ['ENG', 'ESP']) expect(form().getByRole('button', { name })).toBeDisabled();
    await user.type(form().getByLabelText('Translation (Spanish)'), 'Hola');
    await user.click(form().getByRole('button', { name: 'ESP' }));
    expect(preview.getByText('Hola')).toBeVisible();
    await user.clear(form().getByLabelText('Translation (Spanish)'));
    expect(preview.getByText('Hello')).toBeVisible();
});

it('disables an announcement with its switch', async () => {
    mockApi({ [`PATCH ${URL}1/`]: { ...SALE, enabled: false } });
    const { user } = renderApp(<AdminAnnouncements />);
    const toggle = await screen.findByRole('switch', { name: 'Show Big sale' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(lastRequest('PATCH', `${URL}1/`).body).toEqual({ enabled: false });
});

it('puts the switch back when the change is not saved', async () => {
    mockApi({ [`PATCH ${URL}1/`]: networkError });
    const { user } = renderApp(<AdminAnnouncements />);
    const toggle = await screen.findByRole('switch', { name: 'Show Big sale' });
    await user.click(toggle);
    expect(await screen.findByText('Could not reach the server. Please try again.')).toBeVisible();
    expect(toggle).toBeChecked();
});

describe('discount codes', () => {
    const CODES = 'GET /api/discount-codes/?status=unused';
    const picker = () => form().queryByRole('combobox', { name: 'Add a discount code' });

    const pick = async (user: ReturnType<typeof renderApp>['user']) => {
        await waitFor(() => expect(picker()).not.toHaveAttribute('aria-disabled'));
        await user.click(picker()!);
        await user.click(await screen.findByRole('option', { name: 'SAVE-2345: 15% off, 100 uses left, valid until 12/31/2099' }));
    };

    beforeEach(() => mockApi({ [CODES]: [makeDiscountCode({ code: 'SAVE-2345', percentage: 15, uses_left: 100, expires_on: '2099-12-31' })] }));

    it('adds the chosen code to the written texts, once', async () => {
        const { user } = renderApp(<AdminAnnouncements />);
        await screen.findByText('Big sale');
        const text = form().getByLabelText(/^Text \(English\)/);
        const translation = form().getByLabelText('Translation (Spanish)');
        await user.type(text, 'Use');
        await pick(user);
        expect(text).toHaveValue('Use **SAVE-2345**');
        // An empty translation stays empty, so that the English text is shown.
        expect(translation).toHaveValue('');
        await user.type(translation, 'Usa');
        await pick(user);
        expect(text).toHaveValue('Use **SAVE-2345**');
        expect(translation).toHaveValue('Usa **SAVE-2345**');
    });

    it('says when a code does not expire', async () => {
        mockApi({ [CODES]: [makeDiscountCode()] });
        const { user } = renderApp(<AdminAnnouncements />);
        await waitFor(() => expect(picker()).not.toHaveAttribute('aria-disabled'));
        await user.click(picker()!);
        expect(await screen.findByRole('option', { name: 'ABCD-2345: 30% off, 1 use left, no expiration' })).toBeVisible();
    });

    it('does not pass the length limit', async () => {
        const { user } = renderApp(<AdminAnnouncements />);
        await screen.findByText('Big sale');
        await user.click(form().getByLabelText(/^Text \(English\)/));
        await user.paste('x'.repeat(195));
        await pick(user);
        expect(screen.getByText('There is no room for the code: shorten the text first.')).toBeVisible();
        expect(form().getByLabelText(/^Text \(English\)/)).toHaveValue('x'.repeat(195));
    });

    it('is only offered for the discounts type', async () => {
        const { user } = renderApp(<AdminAnnouncements />);
        await screen.findByText('Big sale');
        expect(picker()).toBeInTheDocument();
        await user.click(form().getByRole('combobox', { name: 'Type' }));
        await user.click(await screen.findByRole('option', { name: 'Info' }));
        expect(picker()).not.toBeInTheDocument();
    });

    it('says when the codes cannot be loaded', async () => {
        mockApi({ [CODES]: networkError });
        renderApp(<AdminAnnouncements />);
        expect(await screen.findByText('Could not load the codes.')).toBeVisible();
    });
});

describe('filters', () => {
    const OFF = { id: 2, type: 'info', text: 'Closed in August', translation: '', enabled: false };

    const choose = async (user: ReturnType<typeof renderApp>['user'], label: string, option: string) => {
        await user.click(within(screen.getByRole('search')).getByRole('combobox', { name: label }));
        await user.click(await screen.findByRole('option', { name: option }));
    };

    it.each([
        ['Type', 'Info', 'Closed in August', 'Big sale'],
        ['Status', 'Disabled', 'Closed in August', 'Big sale'],
        ['Status', 'Enabled', 'Big sale', 'Closed in August'],
    ])('%s: %s', async (label, option, shown, hidden) => {
        mockApi({ [`GET ${URL}`]: [SALE, OFF] });
        const { user } = renderApp(<AdminAnnouncements />);
        await screen.findByText('Closed in August');
        await choose(user, label, option);
        expect(screen.getByText(shown)).toBeVisible();
        expect(screen.queryByText(hidden)).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Clear' }));
        expect(await screen.findByText(hidden)).toBeVisible();
    });
});

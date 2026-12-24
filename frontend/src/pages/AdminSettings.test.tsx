import { screen, waitFor } from '@testing-library/react';
import { lastRequest, mockApi, reply } from '../../test/api';
import { renderApp } from '../../test/render';
import { DEFAULT_SETTINGS, getSettings } from '../settings/settingsStore';
import AdminSettings from './AdminSettings';

const URL = '/api/settings/';
const USAGE = '/api/settings/usage/';
const field = (name: string) => screen.getByRole('textbox', { name });
const openTab = async (name: string) => {
    const view = renderApp(<AdminSettings />);
    await view.user.click(await screen.findByRole('tab', { name }));
    return view;
};

beforeEach(() => mockApi({ [`GET ${USAGE}`]: { album_types: { wedding: 2 }, roles: { admin: 1, user: 3 } } }));
afterEach(() => jest.restoreAllMocks());

const trash = (name: string) => screen.getByRole('button', { name: `Remove ${name}` });

it('does not remove an album type that has albums', async () => {
    await openTab('Albums');
    expect(trash('wedding')).toBeDisabled();
    expect(screen.getByText('In use by 2')).toBeVisible();
    expect(trash('family')).toBeEnabled();
});

it.each([['Albums', 'album_types', 'family'], ['Users', 'roles', 'editor']] as const)(
    'removes an unused one of %s at once, after confirming', async (tabName, list, value) => {
        const kept = DEFAULT_SETTINGS[list].filter((option) => option.value !== value);
        mockApi({ [`PATCH ${URL}`]: { ...DEFAULT_SETTINGS, [list]: kept } });
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const { user } = await openTab(tabName);
        await user.click(trash(value));
        await waitFor(() => expect(screen.queryByRole('button', { name: `Remove ${value}` })).not.toBeInTheDocument());
        expect(lastRequest('PATCH').body).toEqual({ [list]: kept });
    });

it('keeps it when the removal is not confirmed', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(false);
    const { user } = await openTab('Albums');
    await user.click(trash('family'));
    expect(trash('family')).toBeEnabled();
});

it('saves only the fields of the open tab, and applies them', async () => {
    mockApi({ [`PATCH ${URL}`]: { ...DEFAULT_SETTINGS, currency_symbol: 'E' } });
    const { user } = renderApp(<AdminSettings />);
    const currency = await screen.findByRole('textbox', { name: 'Currency symbol' });
    await user.clear(currency);
    await user.type(currency, 'E');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Settings saved.')).toBeVisible();
    expect(lastRequest('PATCH').body).toEqual({
        max_quantity: 99,
        max_new_codes: 50,
        currency_symbol: 'E',
        order_statuses: DEFAULT_SETTINGS.order_statuses,
    });
    expect(getSettings().currency_symbol).toBe('E');
});

it('adds an album type, without letting the saved identifiers change', async () => {
    mockApi({ [`PATCH ${URL}`]: DEFAULT_SETTINGS });
    const { user } = await openTab('Albums');
    expect(screen.getAllByRole('textbox', { name: 'Identifier' })[0]).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.type(screen.getAllByRole('textbox', { name: 'Identifier' })[3], 'Newborn');
    await user.type(screen.getAllByRole('textbox', { name: 'Name (EN)' })[3], 'Newborn');
    await user.type(screen.getAllByRole('textbox', { name: 'Name (ES)' })[3], 'Bebé');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(lastRequest('PATCH').body).toMatchObject({
        album_types: [...DEFAULT_SETTINGS.album_types, { value: 'newborn', labels: { en: 'Newborn', es: 'Bebé' } }],
    }));
});

it('does not remove the roles the website depends on', async () => {
    await openTab('Users');
    expect(screen.getByRole('button', { name: 'Remove admin' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove user' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove editor' })).toBeEnabled();
});

it('shows why a change was rejected', async () => {
    mockApi({ [`PATCH ${URL}`]: reply(400, { contact_email: ['Enter a valid email address.'] }) });
    const { user } = await openTab('Contact');
    await user.type(field('Public email'), 'x');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Public email: Enter a valid email address.');
});

it('offers no form when the settings cannot be loaded', async () => {
    mockApi({ [`GET ${URL}`]: reply(500) });
    renderApp(<AdminSettings />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the settings.');
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
});

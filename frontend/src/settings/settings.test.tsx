import { screen } from '@testing-library/react';
import { mockApi, reply } from '../../test/api';
import { renderApp } from '../../test/render';
import { formatPrice } from '../cart/CartContext';
import NavBar from '../components/NavBar';
import SettingsLoader from './SettingsLoader';
import { DEFAULT_SETTINGS } from './settingsStore';

const app = (
    <SettingsLoader>
        <p>{'Ready'}</p>
        <NavBar />
    </SettingsLoader>
);

it('uses the saved values once they are loaded', async () => {
    mockApi({
        'GET /api/settings/': {
            ...DEFAULT_SETTINGS,
            currency_symbol: 'E',
            album_types: [{ value: 'newborn', labels: { en: 'Newborn', es: 'Bebé' } }],
        },
    });
    const { user } = renderApp(app);
    await screen.findByText('Ready');
    expect(formatPrice(3)).toBe('E3.00');
    await user.click(screen.getByRole('button', { name: 'Portfolio' }));
    expect(await screen.findByRole('menuitem', { name: 'Newborn' })).toBeVisible();
});

it('works with the reference values when they cannot be loaded', async () => {
    mockApi({ 'GET /api/settings/': reply(500) });
    renderApp(app);
    expect(await screen.findByText('Ready')).toBeVisible();
    expect(formatPrice(3)).toBe('$3.00');
});

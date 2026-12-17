import i18n from '../i18n';
import { orderStatuses } from './orderStatus';
import { ORDER_STATUSES } from '../constants/app.constant';

it('lists the statuses of the API, in display order', () => {
    expect(orderStatuses(i18n.t).map(({ value, label }) => [value, label])).toEqual([
        ['completed', 'Completed'],
        ['pending', 'Pending'],
        ['cancelled', 'Cancelled'],
    ]);
});

it('translates the labels to the chosen language', async () => {
    await i18n.changeLanguage('es');
    expect(orderStatuses(i18n.t).map(({ label }) => label)).toEqual(['Completado', 'Pendiente', 'Cancelado']);
});

it('gives each status its own color', () => {
    const colors = ORDER_STATUSES.map(({ color }) => color);
    expect(new Set(colors).size).toBe(3);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
});

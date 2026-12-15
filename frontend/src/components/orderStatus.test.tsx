import { ORDER_STATUSES } from './orderStatus';

it('lists the statuses of the API, in display order', () => {
    expect(ORDER_STATUSES.map(({ value, label }) => [value, label])).toEqual([
        ['completed', 'Completed'],
        ['pending', 'Pending'],
        ['cancelled', 'Cancelled'],
    ]);
});

it('gives each status its own color', () => {
    const colors = ORDER_STATUSES.map(({ color }) => color);
    expect(new Set(colors).size).toBe(3);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
});

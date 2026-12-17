import { renderHook } from '@testing-library/react';
import { formatPrice, formatSize, useCart } from './CartContext';
import { CURRENCY_SYMBOL, MAX_QUANTITY } from '../constants/app.constant';

it('uses the limits and currency of the backend', () => {
    expect(MAX_QUANTITY).toBe(99);
    expect(CURRENCY_SYMBOL).toBe('$');
});

it.each([[0, '$0.00'], [3, '$3.00'], [3.5, '$3.50'], [0.1 + 0.2, '$0.30'], [1234.567, '$1,234.57']])(
    'formats the price %p as %s',
    (amount, text) => {
        expect(formatPrice(amount)).toBe(text);
    },
);

it.each([['4x6', '4 × 6 in'], ['11x14', '11 × 14 in']])('formats the size %s as %s', (size, text) => {
    expect(formatSize(size)).toBe(text);
});

it('cannot be used outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useCart())).toThrow('useCart must be used inside <CartProvider>');
});

import { createContext, useContext } from 'react';
import { CartContextValue } from '../interfaces/Interfaces';
import { getSettings } from '../settings/settingsStore';

export const formatPrice = (amount: number) => `${getSettings().currency_symbol}${amount.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const formatSize = (size: string) => `${size.replace('x', ' × ')} in`;

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
    const value = useContext(CartContext);
    if (!value) throw new Error('useCart must be used inside <CartProvider>');
    return value;
}

import { createContext, useContext } from 'react';
import { CartContextValue } from '../interfaces/Interfaces';
import { CURRENCY_SYMBOL } from '../constants/app.constant';

export const formatPrice = (amount: number) => `${CURRENCY_SYMBOL}${amount.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const formatSize = (size: string) => `${size.replace('x', ' × ')} in`;

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
    const value = useContext(CartContext);
    if (!value) throw new Error('useCart must be used inside <CartProvider>');
    return value;
}

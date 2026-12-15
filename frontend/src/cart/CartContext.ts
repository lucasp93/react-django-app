import { createContext, useContext } from 'react';
import { Photo } from '../interfaces/Interfaces';

export const MAX_QUANTITY = 99;

/** Also in backend/apps/orders/pricing.py, for the emails. */
export const CURRENCY_SYMBOL = '$';
export const formatPrice = (amount: number) => `${CURRENCY_SYMBOL}${amount.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const formatSize = (size: string) => `${size.replace('x', ' × ')} in`;

export interface CartItem {
    photoId: number;
    name: string;
    url: string;
    size: string;
    quantity: number;
}

export interface CartContextValue {
    items: CartItem[];
    /** Price of each print size, or null until loaded from the backend. */
    prices: Map<string, number> | null;
    pricesError: string;
    /** Number of photos, counting quantities. */
    count: number;
    total: number;
    addPhoto: (photo: Photo, size: string) => void;
    /** Zero removes the item. */
    setQuantity: (item: CartItem, quantity: number) => void;
    removePhotos: (photoIds: number[]) => void;
    clear: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
    const value = useContext(CartContext);
    if (!value) throw new Error('useCart must be used inside <CartProvider>');
    return value;
}

import { ReactNode, useEffect, useMemo, useState } from 'react';
import i18n from '../i18n';
import { CartContext } from './CartContext';
import { CartContextValue, CartItem } from '../interfaces/Interfaces';
import { CART_STORAGE_KEY } from '../constants/app.constant';
import { getSettings } from '../settings/settingsStore';

/** The browser storage can be damaged, edited or left by an older version of the app. */
function isCartItem(value: unknown): value is CartItem {
    if (!value || typeof value !== 'object') return false;
    const { photoId, name, url, size, orientation, quantity } = value as Record<string, unknown>;
    return (
        Number.isInteger(photoId) &&
        [name, url, size].every((text) => typeof text === 'string') &&
        [undefined, 'portrait', 'landscape'].includes(orientation as string | undefined) &&
        Number.isInteger(quantity) &&
        Number(quantity) >= 1
    );
}

function loadItems(): CartItem[] {
    try {
        const items: unknown = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
        const max = getSettings().max_quantity;
        return Array.isArray(items) ? items.filter(isCartItem).map((item) => ({ ...item, quantity: Math.min(item.quantity, max) })) : [];
    } catch {
        return [];
    }
}

const isSame = (a: CartItem, b: CartItem) => a.photoId === b.photoId && a.size === b.size && a.orientation === b.orientation;

/** Keeps the cart in the browser, so it works without an account and survives reloads. */
function CartProvider({ children }: { children: ReactNode }) {
    const [storedItems, setItems] = useState(loadItems);
    const [prices, setPrices] = useState<Map<string, number> | null>(null);
    const [pricesError, setPricesError] = useState('');

    useEffect(() => {
        fetch('/api/orders/sizes/')
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((sizes: { size: string; price: string }[]) =>
                setPrices(new Map(sizes.map(({ size, price }) => [size, Number(price)]))),
            )
            .catch(() => setPricesError(i18n.t('cartProvider.pricesError')));
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(storedItems));
        } catch {
            // Storage is blocked or full: the cart still works until the page is closed.
        }
    }, [storedItems]);

    const value = useMemo<CartContextValue>(() => {
        // Skip sizes that are no longer sold.
        const items = prices ? storedItems.filter((item) => prices.has(item.size)) : storedItems;
        return {
            items,
            prices,
            pricesError,
            count: items.reduce((sum, item) => sum + item.quantity, 0),
            total: items.reduce((sum, item) => sum + (prices?.get(item.size) ?? 0) * item.quantity, 0),
            addPhoto: (photo, size, orientation) => {
                const added: CartItem = { photoId: Number(photo.id), name: photo.name, url: photo.url, size, orientation, quantity: 1 };
                setItems((current) =>
                    current.some((item) => isSame(item, added))
                        ? current.map((item) =>
                            isSame(item, added) ? { ...item, quantity: Math.min(item.quantity + 1, getSettings().max_quantity) } : item)
                        : [...current, added],
                );
            },
            setQuantity: (target, quantity) =>
                setItems((current) =>
                    current
                        .map((item) => (isSame(item, target) ? { ...item, quantity: Math.min(quantity, getSettings().max_quantity) } : item))
                        .filter((item) => item.quantity > 0),
                ),
            removePhotos: (photoIds) => setItems((current) => current.filter((item) => !photoIds.includes(item.photoId))),
            clear: () => setItems([]),
        };
    }, [storedItems, prices, pricesError]);

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export default CartProvider;

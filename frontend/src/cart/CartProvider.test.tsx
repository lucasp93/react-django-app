import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { deferred, mockApi, networkError, reply, requests } from '../../test/api';
import { SIZES, makeCartItem, makePhoto } from '../../test/fixtures';
import CartProvider from './CartProvider';
import { DEFAULT_SETTINGS, setSettings } from '../settings/settingsStore';
import { useCart } from './CartContext';
import type { CartItem } from '../interfaces/Interfaces';

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

async function renderCart(stored?: CartItem[]) {
    if (stored) localStorage.setItem('cart', JSON.stringify(stored));
    const view = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(view.result.current.prices).not.toBeNull());
    return view;
}

const saved = () => JSON.parse(localStorage.getItem('cart')!);

beforeEach(() => mockApi({ 'GET /api/orders/sizes/': SIZES }));

describe('prices', () => {
    it('are loaded once, as numbers', async () => {
        const { result, rerender } = await renderCart();
        rerender();
        expect([...result.current.prices!]).toEqual([['4x6', 3], ['8x10', 12]]);
        expect(result.current.pricesError).toBe('');
        expect(requests('GET', '/api/orders/sizes/')).toHaveLength(1);
    });

    it.each([
        ['a server error', reply(500, [])],
        ['a network error', networkError],
    ])('show an error after %s', async (_, response) => {
        mockApi({ 'GET /api/orders/sizes/': response });
        const { result } = renderHook(() => useCart(), { wrapper });
        await waitFor(() => expect(result.current.pricesError).toBe('Could not load the prices. Please reload the page.'));
        expect(result.current.prices).toBeNull();
    });

    it('do not hide the cart while loading', async () => {
        const sizes = deferred();
        mockApi({ 'GET /api/orders/sizes/': sizes.handler });
        localStorage.setItem('cart', JSON.stringify([makeCartItem({ quantity: 2 })]));
        const { result } = renderHook(() => useCart(), { wrapper });
        expect(result.current.count).toBe(2);
        expect(result.current.total).toBe(0);
        await act(async () => sizes.resolve(SIZES));
        await waitFor(() => expect(result.current.total).toBe(6));
    });
});

describe('addPhoto', () => {
    it('adds one copy of the photo', async () => {
        const { result } = await renderCart();
        act(() => result.current.addPhoto(makePhoto({ id: '10' }), '4x6'));
        expect(result.current.items).toEqual([makeCartItem()]);
    });

    it('adds up the same photo and size', async () => {
        const { result } = await renderCart();
        act(() => result.current.addPhoto(makePhoto(), '4x6'));
        act(() => result.current.addPhoto(makePhoto(), '4x6'));
        expect(result.current.items).toEqual([makeCartItem({ quantity: 2 })]);
    });

    it('keeps other sizes and photos apart', async () => {
        const { result } = await renderCart();
        act(() => {
            result.current.addPhoto(makePhoto(), '4x6');
            result.current.addPhoto(makePhoto(), '8x10');
            result.current.addPhoto(makePhoto({ id: 11 }), '4x6');
        });
        expect(result.current.items.map((item) => [item.photoId, item.size, item.quantity])).toEqual([
            [10, '4x6', 1],
            [10, '8x10', 1],
            [11, '4x6', 1],
        ]);
    });

    it('stops at 99 copies', async () => {
        const { result } = await renderCart([makeCartItem({ quantity: 99 })]);
        act(() => result.current.addPhoto(makePhoto(), '4x6'));
        expect(result.current.items[0].quantity).toBe(99);
    });
});

describe('setQuantity', () => {
    const small = makeCartItem();
    const large = makeCartItem({ size: '8x10' });

    it('changes only that photo and size', async () => {
        const { result } = await renderCart([small, large]);
        act(() => result.current.setQuantity(large, 4));
        expect(result.current.items).toEqual([small, { ...large, quantity: 4 }]);
    });

    it.each([0, -1])('removes the item at %i', async (quantity) => {
        const { result } = await renderCart([small, large]);
        act(() => result.current.setQuantity(small, quantity));
        expect(result.current.items).toEqual([large]);
    });

    it('stops at 99', async () => {
        const { result } = await renderCart([small]);
        act(() => result.current.setQuantity(small, 150));
        expect(result.current.items[0].quantity).toBe(99);
    });
});

it('removes photos in all their sizes', async () => {
    const kept = makeCartItem({ photoId: 12 });
    const { result } = await renderCart([
        makeCartItem(),
        makeCartItem({ size: '8x10' }),
        makeCartItem({ photoId: 11 }),
        kept,
    ]);
    act(() => result.current.removePhotos([10, 11]));
    expect(result.current.items).toEqual([kept]);
});

it('clears the cart', async () => {
    const { result } = await renderCart([makeCartItem()]);
    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
    expect(saved()).toEqual([]);
});

it('counts the copies and adds up the total', async () => {
    const { result } = await renderCart([makeCartItem({ quantity: 3 }), makeCartItem({ size: '8x10', quantity: 2 })]);
    expect(result.current.count).toBe(5);
    expect(result.current.total).toBe(33);
});

it('leaves out sizes that are no longer sold', async () => {
    const { result } = await renderCart([makeCartItem(), makeCartItem({ size: '1x1', quantity: 5 })]);
    expect(result.current.items).toEqual([makeCartItem()]);
    expect(result.current.count).toBe(1);
    expect(result.current.total).toBe(3);
});

describe('browser storage', () => {
    it('saves every change', async () => {
        const { result } = await renderCart();
        act(() => result.current.addPhoto(makePhoto(), '4x6'));
        expect(saved()).toEqual([makeCartItem()]);
    });

    it('survives a reload', async () => {
        const first = await renderCart();
        act(() => first.result.current.addPhoto(makePhoto(), '8x10'));
        first.unmount();
        const { result } = await renderCart();
        expect(result.current.items).toEqual([makeCartItem({ size: '8x10' })]);
    });

    it.each(['not json', '{"a":1}', 'null', '"text"'])('starts empty when it holds %s', async (value) => {
        localStorage.setItem('cart', value);
        const { result } = await renderCart();
        expect(result.current.items).toEqual([]);
    });

    it('works when storage is blocked', async () => {
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        const { result } = await renderCart();
        act(() => result.current.addPhoto(makePhoto(), '4x6'));
        expect(result.current.count).toBe(1);
    });

    it.each([
        ['null', null],
        ['a number', 5],
        ['a list', []],
        ['an empty object', {}],
        ['a missing size', { ...makeCartItem(), size: undefined }],
        ['a size that is not text', { ...makeCartItem(), size: 4 }],
        ['a name that is an object', { ...makeCartItem(), name: {} }],
        ['a missing URL', { ...makeCartItem(), url: null }],
        ['a photo id as text', { ...makeCartItem(), photoId: '10' }],
        ['a quantity as text', { ...makeCartItem(), quantity: '2' }],
        ['a quantity of 0', { ...makeCartItem(), quantity: 0 }],
        ['half a photo', { ...makeCartItem(), quantity: 1.5 }],
    ])('drops %s and keeps the good items', async (_, damaged) => {
        const good = makeCartItem({ photoId: 11 });
        localStorage.setItem('cart', JSON.stringify([damaged, good]));
        const { result } = await renderCart();
        expect(result.current.items).toEqual([good]);
        expect(saved()).toEqual([good]);
    });
});

it('keeps the two orientations of a photo and size apart', async () => {
    const { result } = await renderCart([]);
    act(() => result.current.addPhoto(makePhoto(), '4x6', 'portrait'));
    act(() => result.current.addPhoto(makePhoto(), '4x6', 'landscape'));
    act(() => result.current.addPhoto(makePhoto(), '4x6', 'landscape'));
    expect(result.current.items.map(({ orientation, quantity }) => [orientation, quantity])).toEqual([['portrait', 1], ['landscape', 2]]);
});

it('lowers a stored quantity to the maximum of the settings, keeping the photo', async () => {
    setSettings({ ...DEFAULT_SETTINGS, max_quantity: 5 });
    const { result } = await renderCart([makeCartItem({ quantity: 100 })]);
    expect(result.current.items[0].quantity).toBe(5);
});

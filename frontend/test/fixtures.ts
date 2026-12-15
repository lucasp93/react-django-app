import type { Album, Order, OrderItem, Photo, User } from '../src/interfaces/Interfaces';
import type { PlacedOrder } from '../src/cart/FinishOrderDialog';
import type { CartItem } from '../src/cart/CartContext';

export const MEMBER: User = {
    id: 2,
    username: 'member',
    role: 'user',
    email: 'member@example.com',
    first_name: 'Mia',
    last_name: 'Member',
    phone: '555 0002',
};

export const ADMIN: User = { id: 1, username: 'boss', role: 'admin', email: 'boss@example.com' };
export const EDITOR: User = { id: 3, username: 'eddie', role: 'editor', email: 'eddie@example.com' };

export const SIZES = [
    { size: '4x6', price: '3.00' },
    { size: '8x10', price: '12.00' },
];

export const makeAlbum = (fields: Partial<Album> = {}): Album => ({
    id: 1,
    name: 'Summer',
    event: 'wedding',
    author: 'Ann',
    ...fields,
});

export const makePhoto = (fields: Partial<Photo> = {}): Photo => ({
    id: 10,
    album: 1,
    name: 'Beach',
    author: 'Ann',
    featured: false,
    url: 'https://example.com/beach.jpg',
    is_favorite: false,
    ...fields,
});

export const makeCartItem = (fields: Partial<CartItem> = {}): CartItem => ({
    photoId: 10,
    name: 'Beach',
    url: 'https://example.com/beach.jpg',
    size: '4x6',
    quantity: 1,
    ...fields,
});

export const makeOrderItem = (fields: Partial<OrderItem> = {}): OrderItem => ({
    id: 100,
    photo: 10,
    photo_name: 'Beach',
    photo_url: 'https://example.com/beach.jpg',
    size: '4x6',
    unit_price: '3.00',
    quantity: 3,
    subtotal: '9.00',
    ...fields,
});

export const makeOrder = (fields: Partial<Order> = {}): Order => ({
    id: 12,
    number: 'ORD-12',
    first_name: 'Carla',
    last_name: 'Diaz',
    email: 'carla@example.com',
    phone: '555 1234',
    status: 'pending',
    total: '9.00',
    created_at: '2026-03-15T12:00:00Z',
    items: [makeOrderItem()],
    ...fields,
});

export const makePlacedOrder = (fields: Partial<PlacedOrder> = {}): PlacedOrder => ({
    ...makeOrder(),
    email_sent: true,
    ...fields,
});

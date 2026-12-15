
export interface Photo {
    id?: number | string;
    album?: number | string;
    name: string;
    author: string;
    featured: boolean;
    url: string;
    /** Whether the logged-in user marked it as favorite. */
    is_favorite?: boolean;
}

export interface Album {
    id?: number | string;
    name: string;
    event: string;
    author: string;
}

export interface User {
    id?: number | string;
    username: string;
    role: string;
    email: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
}

export interface OrderItem {
    id: number;
    photo: number | null;
    photo_name: string;
    photo_url: string;
    size: string;
    unit_price: string;
    quantity: number;
    subtotal: string;
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled';

export interface Order {
    id: number;
    /** Such as ORD-12. */
    number: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    status: OrderStatus;
    total: string;
    created_at: string;
    items: OrderItem[];
}

export interface FormProps {
    action: 'create' | 'edit';
}
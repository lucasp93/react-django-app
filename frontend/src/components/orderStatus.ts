import { OrderStatus } from '../interfaces/Interfaces';

/** In the order they are listed and stacked. The colors stay distinct for color-blind people. */
export const ORDER_STATUSES: { value: OrderStatus; label: string; color: string }[] = [
    { value: 'completed', label: 'Completed', color: '#00b894' },
    { value: 'pending', label: 'Pending', color: '#f2a600' },
    { value: 'cancelled', label: 'Cancelled', color: '#ec4647' },
];

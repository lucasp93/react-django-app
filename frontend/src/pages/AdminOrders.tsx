import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import OrdersTable from '../components/OrdersTable';
import { Order, OrderStatus } from '../interfaces/Interfaces';

const NO_FILTERS = { number: '', first_name: '', last_name: '', email: '' };

const FILTER_FIELDS: { name: keyof typeof NO_FILTERS; label: string; placeholder?: string }[] = [
    { name: 'number', label: 'Order number', placeholder: 'ORD-1' },
    { name: 'first_name', label: 'Name' },
    { name: 'last_name', label: 'Last name' },
    { name: 'email', label: 'Email' },
];

function AdminOrders() {
    const [filters, setFilters] = useState(NO_FILTERS);
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let stale = false;
        // Wait for a pause in typing before searching.
        const timer = setTimeout(async () => {
            setLoading(true);
            setError('');
            try {
                const response = await apiFetch(`/api/orders/?${new URLSearchParams(filters)}`);
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setOrders(data);
                else setError(errorMessage(data, 'Could not load the orders.'));
            } catch {
                if (!stale) setError('Could not load the orders.');
            } finally {
                if (!stale) setLoading(false);
            }
        }, 300);
        return () => {
            stale = true;
            clearTimeout(timer);
        };
    }, [filters]);

    const changeStatus = async (order: Order, status: OrderStatus) => {
        setError('');
        try {
            const response = await apiFetch(`/api/orders/${order.id}/`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status }),
            });
            const data = await response.json().catch(() => null);
            if (response.ok) setOrders((current) => current.map((item) => (item.id === data.id ? data : item)));
            else setError(errorMessage(data, `Could not update ${order.number}.`));
        } catch {
            setError('Could not reach the server. Please try again.');
        }
    };

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">Orders</Typography>
            <Paper role="search" className="rounded-lg p-4 shadow-md sm:p-6">
                <div className="grid items-center gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)_auto]">
                    {FILTER_FIELDS.map(({ name, label, placeholder }) => (
                        <TextField
                            key={name}
                            label={label}
                            placeholder={placeholder}
                            size="small"
                            fullWidth
                            autoComplete="off"
                            value={filters[name]}
                            onChange={(e) => setFilters((current) => ({ ...current, [name]: e.target.value }))}
                        />
                    ))}
                    <Button onClick={() => setFilters(NO_FILTERS)}>Clear</Button>
                </div>
                {error && <Alert severity="error" className="mt-4">{error}</Alert>}
            </Paper>
            <OrdersTable orders={orders} loading={loading} emptyMessage="No orders found" showClient showToolbar onStatusChange={changeStatus} />
        </div>
    );
}

export default AdminOrders;

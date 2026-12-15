import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import OrdersTable from '../components/OrdersTable';
import { Order } from '../interfaces/Interfaces';

/** Orders placed by the logged-in user. */
function UserOrders() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let stale = false;
        (async () => {
            try {
                const response = await apiFetch('/api/orders/mine/');
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setOrders(data);
                else setError(errorMessage(data, 'Could not load your orders.'));
            } catch {
                if (!stale) setError('Could not load your orders.');
            } finally {
                if (!stale) setLoading(false);
            }
        })();
        return () => {
            stale = true;
        };
    }, []);

    return (
        <div className="flex w-full max-w-3xl flex-col gap-4">
            <Typography variant="h4" component="h1">My orders</Typography>
            {error
                ? <Alert severity="error">{error}</Alert>
                : <OrdersTable orders={orders} loading={loading} emptyMessage="You have no orders yet" />}
        </div>
    );
}

export default UserOrders;

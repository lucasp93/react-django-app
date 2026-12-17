import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import OrdersTable from '../components/OrdersTable';
import { Order } from '../interfaces/Interfaces';

/** Orders placed by the logged-in user. */
function UserOrders() {
    const { t, i18n } = useTranslation();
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
                else setError(errorMessage(data, i18n.t('userOrdersPage.loadError')));
            } catch {
                if (!stale) setError(i18n.t('userOrdersPage.loadError'));
            } finally {
                if (!stale) setLoading(false);
            }
        })();
        return () => {
            stale = true;
        };
    }, [i18n]);

    return (
        <div className="flex w-full max-w-3xl flex-col gap-4">
            <Typography variant="h4" component="h1">{t('userOrdersPage.title')}</Typography>
            {error
                ? <Alert severity="error">{error}</Alert>
                : <OrdersTable orders={orders} loading={loading} emptyMessage={t('userOrdersPage.empty')} />}
        </div>
    );
}

export default UserOrders;

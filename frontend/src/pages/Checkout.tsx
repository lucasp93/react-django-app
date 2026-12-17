import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { CartItems, CartTotal } from '../cart/CartItems';
import FinishOrderDialog from '../cart/FinishOrderDialog';
import { PlacedOrder } from '../interfaces/Interfaces';
import { SESSION_IDLE_EVENT } from '../constants/app.constant';

function Checkout() {
    const { t } = useTranslation();
    const { loading } = useAuth();
    const { items, prices } = useCart();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [order, setOrder] = useState<PlacedOrder | null>(null);

    // Both show personal details, which must not stay on screen after the session closes.
    useEffect(() => {
        const hideDetails = () => {
            setDialogOpen(false);
            setOrder(null);
        };
        window.addEventListener(SESSION_IDLE_EVENT, hideDetails);
        return () => window.removeEventListener(SESSION_IDLE_EVENT, hideDetails);
    }, []);

    if (order && items.length === 0) {
        return (
            <Paper className="w-full max-w-2xl rounded-lg p-6 text-center shadow-md">
                <Typography variant="h4" component="h1" gutterBottom>{t('checkoutPage.thankYou')}</Typography>
                <Typography className="mb-4">
                    <Trans i18nKey="checkoutPage.orderNumber" values={{ number: order.number }} components={{ strong: <strong /> }} />
                </Typography>
                {order.email_sent
                    ? <Alert severity="success" className="text-left">{t('checkoutPage.emailSent', { email: order.email })}</Alert>
                    : (
                        <Alert severity="warning" className="text-left">
                            {t('checkoutPage.emailNotSent')}
                        </Alert>
                    )}
                <Button component={Link} to="/albums" variant="contained" className="mt-4">{t('common.keepShopping')}</Button>
            </Paper>
        );
    }

    return (
        <div className="flex w-full max-w-2xl flex-col gap-4">
            <Typography variant="h4" component="h1">{t('checkoutPage.title')}</Typography>
            <Paper className="rounded-lg p-4 shadow-md sm:p-6">
                <CartItems />
                <div className="flex flex-col gap-4 border-t border-gray-200 pt-4">
                    <CartTotal />
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button component={Link} to="/albums">{t('common.keepShopping')}</Button>
                        <Button
                            variant="contained"
                            disabled={items.length === 0 || !prices || loading}
                            onClick={() => setDialogOpen(true)}
                        >
                            {t('checkoutPage.finishOrder')}
                        </Button>
                    </div>
                </div>
            </Paper>
            {dialogOpen && (
                <FinishOrderDialog
                    onClose={() => setDialogOpen(false)}
                    onPlaced={(placed) => {
                        setDialogOpen(false);
                        setOrder(placed);
                    }}
                />
            )}
        </div>
    );
}

export default Checkout;

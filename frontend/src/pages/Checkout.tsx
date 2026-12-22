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
import { formatPrice } from '../cart/CartContext';
import DiscountCodeForm from '../cart/DiscountCodeForm';
import FinishOrderDialog from '../cart/FinishOrderDialog';
import { AppliedDiscount, PlacedOrder } from '../interfaces/Interfaces';
import { SESSION_IDLE_EVENT } from '../constants/app.constant';

function Checkout() {
    const { t } = useTranslation();
    const { loading } = useAuth();
    const { items, prices, total } = useCart();
    const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [order, setOrder] = useState<PlacedOrder | null>(null);

    // Both show personal details, which must not stay on screen after the session closes.
    useEffect(() => {
        const hideDetails = () => {
            setDialogOpen(false);
            setOrder(null);
            setDiscount(null);
        };
        window.addEventListener(SESSION_IDLE_EVENT, hideDetails);
        return () => window.removeEventListener(SESSION_IDLE_EVENT, hideDetails);
    }, []);

    // The server works it out again when the order is placed, with the same rounding to cents.
    const discountAmount = discount ? Math.round(total * discount.percentage) / 100 : 0;

    if (order && items.length === 0) {
        return (
            <Paper className="w-full max-w-2xl rounded-lg p-6 text-center shadow-md">
                <Typography variant="h4" component="h1" gutterBottom>{t('checkoutPage.thankYou')}</Typography>
                <Typography className="mb-4">
                    <Trans i18nKey="checkoutPage.orderNumber" values={{ number: order.number }} components={{ strong: <strong /> }} />
                </Typography>
                {order.discount_code && (
                    <Typography className="mb-4 text-gray-700">
                        {t('checkoutPage.discountApplied', { percentage: order.discount_percent, amount: formatPrice(Number(order.discount_amount)) })}
                        {' · '}
                        {t('checkoutPage.totalPaid', { total: formatPrice(Number(order.total)) })}
                    </Typography>
                )}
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
                    {items.length > 0 && <DiscountCodeForm applied={discount} onApply={setDiscount} onRemove={() => setDiscount(null)} />}
                    {discount && prices ? (
                        <div className="flex flex-col gap-1">
                            <div className="flex justify-between text-gray-700">
                                <span>{t('checkoutPage.subtotal')}</span>
                                <span className="tabular-nums">{formatPrice(total)}</span>
                            </div>
                            <div className="flex justify-between text-gray-700">
                                <span>{t('checkoutPage.discount', { percentage: discount.percentage })}</span>
                                <span className="tabular-nums">−{formatPrice(discountAmount)}</span>
                            </div>
                            <div className="flex justify-between text-lg font-medium">
                                <span>{t('common.total')}</span>
                                <span className="tabular-nums">{formatPrice(total - discountAmount)}</span>
                            </div>
                        </div>
                    ) : <CartTotal />}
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
                    discountCode={discount?.code}
                    onDiscountRejected={() => setDiscount(null)}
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

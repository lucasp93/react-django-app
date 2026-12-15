import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { SESSION_IDLE_EVENT } from '../auth/inactivity';
import { useCart } from '../cart/CartContext';
import { CartItems, CartTotal } from '../cart/CartItems';
import FinishOrderDialog, { PlacedOrder } from '../cart/FinishOrderDialog';

function Checkout() {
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
                <Typography variant="h4" component="h1" gutterBottom>Thank you!</Typography>
                <Typography className="mb-4">Your order number is <strong>{order.number}</strong></Typography>
                {order.email_sent
                    ? <Alert severity="success" className="text-left">We sent the order details to {order.email}.</Alert>
                    : (
                        <Alert severity="warning" className="text-left">
                            We received your order, but the confirmation email could not be sent. Please write down your order number.
                        </Alert>
                    )}
                <Button component={Link} to="/albums" variant="contained" className="mt-4">Keep shopping</Button>
            </Paper>
        );
    }

    return (
        <div className="flex w-full max-w-2xl flex-col gap-4">
            <Typography variant="h4" component="h1">Checkout</Typography>
            <Paper className="rounded-lg p-4 shadow-md sm:p-6">
                <CartItems />
                <div className="flex flex-col gap-4 border-t border-gray-200 pt-4">
                    <CartTotal />
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button component={Link} to="/albums">Keep shopping</Button>
                        <Button
                            variant="contained"
                            disabled={items.length === 0 || !prices || loading}
                            onClick={() => setDialogOpen(true)}
                        >
                            Finish order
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

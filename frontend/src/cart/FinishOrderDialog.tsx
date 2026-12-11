import { FormEvent, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { apiFetch, errorMessage } from '../auth/api';
import { useAuth } from '../auth/AuthContext';
import { Order } from '../interfaces/Interfaces';
import { useCart } from './CartContext';

export type PlacedOrder = Order & { email_sent: boolean };

interface FinishOrderDialogProps {
    onClose: () => void;
    onPlaced: (order: PlacedOrder) => void;
}

/** Asks for the client's details, prefilled from the account when logged in, and places the order. */
function FinishOrderDialog({ onClose, onPlaced }: FinishOrderDialogProps) {
    const { user, refreshUser } = useAuth();
    const { items, removePhotos, clear } = useCart();
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const details = Object.fromEntries(new FormData(event.currentTarget));
        setError('');
        setSending(true);
        try {
            const response = await apiFetch('/api/orders/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...details,
                    items: items.map(({ photoId, size, quantity }) => ({ photo: photoId, size, quantity })),
                }),
            });
            const data = await response.json().catch(() => null);
            if (response.ok) {
                clear();
                if (user) refreshUser(); // The order may have completed the profile.
                onPlaced(data);
            } else if (response.status === 401) {
                setError('Your session has expired. Try again to order without an account, or log in first.');
            } else if (data?.unavailable_photos) {
                removePhotos(data.unavailable_photos.map(Number));
                setError('Some photos are no longer available and were removed from your cart. Please review it before finishing.');
            } else {
                setError(errorMessage(data));
            }
        } catch {
            setError('Could not reach the server. Please try again.');
        } finally {
            setSending(false);
        }
    };

    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="finish-order-title">
            <form onSubmit={handleSubmit}>
                <DialogTitle id="finish-order-title">Your details</DialogTitle>
                <DialogContent>
                    <div className="grid gap-4 pt-2 sm:grid-cols-2">
                        <TextField label="Name" name="first_name" autoComplete="given-name" defaultValue={user?.first_name ?? ''} required fullWidth slotProps={{ htmlInput: { maxLength: 150 } }} />
                        <TextField label="Last name" name="last_name" autoComplete="family-name" defaultValue={user?.last_name ?? ''} required fullWidth slotProps={{ htmlInput: { maxLength: 150 } }} />
                        <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" defaultValue={user?.phone ?? ''} required fullWidth slotProps={{ htmlInput: { maxLength: 30 } }} />
                        <TextField label="Email" name="email" type="email" autoComplete="email" defaultValue={user?.email ?? ''} required fullWidth />
                    </div>
                </DialogContent>
                <DialogActions className="px-6">
                    <Button onClick={onClose} disabled={sending}>Cancel</Button>
                    <Button type="submit" variant="contained" disabled={sending || items.length === 0}>
                        {sending ? 'Sending...' : 'Place order'}
                    </Button>
                </DialogActions>
                {error && <Alert severity="error" className="mx-6 mb-4">{error}</Alert>}
            </form>
        </Dialog>
    );
}

export default FinishOrderDialog;

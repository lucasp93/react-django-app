import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { apiFetch, errorMessage } from '../auth/api';
import { useAuth } from '../auth/AuthContext';
import { useCart } from './CartContext';
import { FinishOrderDialogProps } from '../interfaces/Interfaces';

/** Asks for the client's details, prefilled from the account when logged in, and places the order. */
function FinishOrderDialog({ discountCode, onDiscountRejected, onClose, onPlaced }: FinishOrderDialogProps) {
    const { t } = useTranslation();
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
                    ...(discountCode ? { discount_code: discountCode } : {}),
                    items: items.map(({ photoId, size, orientation, quantity }) => ({ photo: photoId, size, orientation, quantity })),
                }),
            });
            const data = await response.json().catch(() => null);
            if (response.ok) {
                clear();
                if (user) refreshUser(); // The order may have completed the profile.
                onPlaced(data);
            } else if (response.status === 401) {
                setError(t('finishOrderDialog.sessionExpired'));
            } else if (data?.discount_code) {
                // Used up since it was checked, or deleted: the order was not placed.
                onDiscountRejected?.();
                setError(t('finishOrderDialog.invalidDiscount'));
            } else if (data?.unavailable_photos) {
                removePhotos(data.unavailable_photos.map(Number));
                setError(t('finishOrderDialog.unavailablePhotos'));
            } else {
                setError(errorMessage(data));
            }
        } catch {
            setError(t('common.serverError'));
        } finally {
            setSending(false);
        }
    };

    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="finish-order-title">
            <form onSubmit={handleSubmit}>
                <DialogTitle id="finish-order-title">{t('finishOrderDialog.title')}</DialogTitle>
                <DialogContent>
                    <div className="grid gap-4 pt-2 sm:grid-cols-2">
                        <TextField label={t('finishOrderDialog.firstName')} name="first_name" autoComplete="given-name" defaultValue={user?.first_name ?? ''} required fullWidth slotProps={{ htmlInput: { maxLength: 150 } }} />
                        <TextField label={t('finishOrderDialog.lastName')} name="last_name" autoComplete="family-name" defaultValue={user?.last_name ?? ''} required fullWidth slotProps={{ htmlInput: { maxLength: 150 } }} />
                        <TextField label={t('finishOrderDialog.phone')} name="phone" type="tel" autoComplete="tel" defaultValue={user?.phone ?? ''} required fullWidth slotProps={{ htmlInput: { maxLength: 30 } }} />
                        <TextField label={t('finishOrderDialog.email')} name="email" type="email" autoComplete="email" defaultValue={user?.email ?? ''} required fullWidth />
                    </div>
                </DialogContent>
                <DialogActions className="px-6">
                    <Button onClick={onClose} disabled={sending}>{t('common.cancel')}</Button>
                    <Button type="submit" variant="contained" disabled={sending || items.length === 0}>
                        {sending ? t('common.sending') : t('finishOrderDialog.placeOrder')}
                    </Button>
                </DialogActions>
                {error && <Alert severity="error" className="mx-6 mb-4">{error}</Alert>}
            </form>
        </Dialog>
    );
}

export default FinishOrderDialog;

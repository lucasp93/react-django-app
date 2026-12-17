import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import { formatPrice, formatSize, useCart } from './CartContext';
import { Photo } from '../interfaces/Interfaces';

/** Asks for the print size before adding a photo to the cart. */
function SizeDialog({ photo, onClose }: { photo: Photo; onClose: () => void }) {
    const { t } = useTranslation();
    const { prices, pricesError, addPhoto } = useCart();
    const [selected, setSelected] = useState('');
    const size = selected || (prices ? [...prices.keys()][0] : '');

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="size-dialog-title">
            <DialogTitle id="size-dialog-title" className="wrap-anywhere">{t('sizeDialog.title', { name: photo.name })}</DialogTitle>
            <DialogContent>
                {pricesError && <Alert severity="error">{pricesError}</Alert>}
                {!prices && !pricesError && <CircularProgress />}
                {prices && (
                    <RadioGroup aria-labelledby="size-dialog-title" value={size} onChange={(e) => setSelected(e.target.value)}>
                        {[...prices].map(([option, price]) => (
                            <FormControlLabel
                                key={option}
                                value={option}
                                control={<Radio />}
                                label={<span className="flex justify-between"><span>{formatSize(option)}</span><span>{formatPrice(price)}</span></span>}
                                slotProps={{ typography: { className: 'grow' } }}
                                className="mr-0"
                            />
                        ))}
                    </RadioGroup>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t('common.cancel')}</Button>
                <Button variant="contained" disabled={!size} onClick={() => { addPhoto(photo, size); onClose(); }}>
                    {t('sizeDialog.addToCart')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default SizeDialog;

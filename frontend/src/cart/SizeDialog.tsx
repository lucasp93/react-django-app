import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import CropLandscapeIcon from '@mui/icons-material/CropLandscape';
import CropPortraitIcon from '@mui/icons-material/CropPortrait';
import { formatPrice, formatSize, useCart } from './CartContext';
import PrintPreview from './PrintPreview';
import { Orientation, Photo } from '../interfaces/Interfaces';

/** Asks for the size and orientation of the print before adding a photo to the cart. */
function SizeDialog({ photo, onClose }: { photo: Photo; onClose: () => void }) {
    const { t } = useTranslation();
    const { prices, pricesError, addPhoto } = useCart();
    const [selected, setSelected] = useState('');
    // Until one is chosen, the orientation is that of the photo.
    const [photoShape, setPhotoShape] = useState<Orientation>('portrait');
    const [chosen, setChosen] = useState<Orientation>();
    const orientation = chosen ?? photoShape;
    const size = selected || (prices ? [...prices.keys()][0] : '');

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="size-dialog-title">
            <DialogTitle id="size-dialog-title" className="text-center wrap-anywhere">{t('sizeDialog.title', { name: photo.name })}</DialogTitle>
            <DialogContent>
                <div className="grid items-center gap-6 sm:grid-cols-2">
                    <PrintPreview photo={photo} size={size} sizes={prices ? [...prices.keys()] : []} orientation={orientation} onPhotoShape={setPhotoShape} />
                    <div className="flex flex-col items-center gap-4">
                        <ToggleButtonGroup exclusive fullWidth size="small" color="primary" aria-label={t('sizeDialog.orientation')} value={orientation} onChange={(_, value) => value && setChosen(value)}>
                            {(['portrait', 'landscape'] as const).map((value) => (
                                <ToggleButton key={value} value={value} className="gap-2 normal-case">
                                    {value === 'portrait' ? <CropPortraitIcon fontSize="small" /> : <CropLandscapeIcon fontSize="small" />}
                                    {t(`sizeDialog.${value}`)}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                        {pricesError && <Alert severity="error">{pricesError}</Alert>}
                        {!prices && !pricesError && <CircularProgress />}
                        {prices && (
                            <ToggleButtonGroup
                                exclusive
                                fullWidth
                                size="small"
                                orientation="vertical"
                                color="primary"
                                aria-labelledby="size-dialog-title"
                                value={size}
                                // Clicking the chosen one again must not leave none chosen.
                                onChange={(_, value) => value && setSelected(value)}
                            >
                                {[...prices].map(([option, price]) => (
                                    <ToggleButton key={option} value={option} className="justify-between gap-4 px-4 normal-case">
                                        <span>{formatSize(option)}</span>
                                        <span className="font-semibold">{formatPrice(price)}</span>
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>
                        )}
                    </div>
                </div>
            </DialogContent>
            <DialogActions className="justify-center gap-2 pb-4">
                <Button variant="outlined" onClick={onClose}>{t('common.cancel')}</Button>
                <Button variant="contained" disabled={!size} onClick={() => { addPhoto(photo, size, orientation); onClose(); }}>
                    {t('sizeDialog.addToCart')}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default SizeDialog;

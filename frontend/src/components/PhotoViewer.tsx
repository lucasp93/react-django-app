import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { Photo } from '../interfaces/Interfaces';

/** Shows one photo as large as the screen allows, without cropping it. */
function PhotoViewer({ photo, onClose }: { photo: Photo; onClose: () => void }) {
    const { t } = useTranslation();
    const titleId = useId();
    return (
        <Dialog
            open
            fullScreen
            onClose={onClose}
            // Not aria-label: MUI would put it outside the element with the dialog role.
            aria-labelledby={titleId}
            slotProps={{ paper: { className: 'bg-black/90 text-white' } }}
        >
            <div className="flex h-full cursor-zoom-out flex-col gap-2 p-2 sm:p-4" onClick={onClose}>
                <div className="flex shrink-0 items-center justify-between gap-4">
                    <span id={titleId} className="truncate pl-2">{photo.name}</span>
                    <IconButton aria-label={t('common.close')} onClick={onClose} color="inherit" autoFocus><CloseIcon /></IconButton>
                </div>
                <img src={photo.url} alt={photo.name} className="min-h-0 w-full grow object-contain" />
            </div>
        </Dialog>
    );
}

export default PhotoViewer;

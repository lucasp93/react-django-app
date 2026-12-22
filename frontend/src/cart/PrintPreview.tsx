import { useTranslation } from 'react-i18next';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { formatSize } from './CartContext';
import { Orientation, Photo } from '../interfaces/Interfaces';

/** Width and height in inches of a size such as "8x10", turned to the orientation. */
function dimensions(size: string, landscape: boolean) {
    const [short, long] = size.split('x').map(Number).sort((a, b) => a - b);
    return landscape ? { width: long, height: short } : { width: short, height: long };
}

/** The longest side of the largest print is drawn this long, in pixels. */
const SCALE_LENGTH = 96;

/**
 * The photo cropped to the shape of the chosen print, and how big that print is next to the largest one.
 * Without a size, the whole photo.
 */
function PrintPreview({ photo, size, sizes, orientation, onPhotoShape }: {
    photo: Photo;
    size: string;
    sizes: string[];
    orientation: Orientation;
    /** Which way the photo itself goes, known once the image arrives. */
    onPhotoShape: (shape: Orientation) => void;
}) {
    const { t } = useTranslation();
    const landscape = orientation === 'landscape';

    const print = size ? dimensions(size, landscape) : null;
    const area = (value: string) => value.split('x').reduce((total, side) => total * Number(side), 1);
    const largest = sizes.length ? sizes.reduce((a, b) => (area(b) > area(a) ? b : a)) : '';
    const max = largest ? dimensions(largest, landscape) : null;
    const scale = max ? SCALE_LENGTH / Math.max(max.width, max.height) : 0;

    return (
        <figure className="m-0 flex flex-col items-center gap-3">
            <div className="flex h-64 w-full items-center justify-center">
                <img
                    src={photo.url}
                    alt={photo.name}
                    onLoad={({ currentTarget }) => onPhotoShape(currentTarget.naturalWidth > currentTarget.naturalHeight ? 'landscape' : 'portrait')}
                    className="max-h-full max-w-full rounded-sm shadow-lg"
                    style={print ? {
                        aspectRatio: `${print.width} / ${print.height}`,
                        objectFit: 'cover',
                        ...(landscape ? { width: '100%' } : { height: '100%' }),
                    } : undefined}
                />
            </div>
            {print && max && (
                <figcaption className="flex flex-col items-center gap-2 text-center">
                    <Typography variant="body2">{t('sizeDialog.preview', { size: formatSize(size) })}</Typography>
                    {/* Decorative: the text below says the same. */}
                    <Box aria-hidden="true" data-testid="size-comparison" className="relative border border-dashed" sx={{ width: max.width * scale, height: max.height * scale, borderColor: 'text.disabled' }}>
                        <Box className="absolute bottom-0 left-0" sx={{ width: print.width * scale, height: print.height * scale, bgcolor: 'primary.main' }} />
                    </Box>
                    <Typography variant="caption" color="text.secondary">{t('sizeDialog.comparison', { size: formatSize(largest) })}</Typography>
                </figcaption>
            )}
        </figure>
    );
}

export default PrintPreview;

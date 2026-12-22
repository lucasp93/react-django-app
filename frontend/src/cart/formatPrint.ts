import { formatSize } from './CartContext';
import { Orientation, Translate } from '../interfaces/Interfaces';

/** Such as "8 × 10 in, Landscape". Without an orientation, only the size. */
export const formatPrint = (t: Translate, size: string, orientation?: Orientation | '') =>
    orientation ? `${formatSize(size)}, ${t(`sizeDialog.${orientation}`)}` : formatSize(size);

import { GridLocaleText } from '@mui/x-data-grid';
import { DATA_GRID_LOCALE_TEXTS } from '../constants/app.constant';

/** Undefined for English, which is the default of the grids. */
export const dataGridLocaleText = (language: string | undefined): Partial<GridLocaleText> | undefined =>
    language ? DATA_GRID_LOCALE_TEXTS[language] : undefined;

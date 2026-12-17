import { Translate } from '../interfaces/Interfaces';
import { ORDER_STATUSES } from '../constants/app.constant';

/** The statuses with their labels in the current language. */
export const orderStatuses = (t: Translate) =>
    ORDER_STATUSES.map((status) => ({ ...status, label: t(`orderStatus.${status.value}`) }));

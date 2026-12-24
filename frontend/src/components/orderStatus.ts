import { Translate } from '../interfaces/Interfaces';
import { getSettings } from '../settings/settingsStore';

/** The statuses with their labels in the current language. */
export const orderStatuses = (t: Translate) =>
    getSettings().order_statuses.map((status) => ({ ...status, label: t(`orderStatus.${status.value}`) }));

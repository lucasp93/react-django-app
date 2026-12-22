import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { apiFetch } from '../auth/api';
import { DiscountCode } from '../interfaces/Interfaces';

/** The codes that can still be used, to put one in an announcement without going to their page. */
function CodePicker({ onPick }: { onPick: (code: string) => void }) {
    const { t, i18n } = useTranslation();
    const [codes, setCodes] = useState<DiscountCode[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let stale = false;
        (async () => {
            try {
                const response = await apiFetch('/api/discount-codes/?status=unused');
                if (!response.ok) throw new Error();
                const data = await response.json();
                if (!stale) setCodes(data);
            } catch {
                if (!stale) setFailed(true);
            }
        })();
        return () => {
            stale = true;
        };
    }, []);

    let help = t('adminAnnouncementsPage.codeHelp');
    if (codes?.length === 0) help = t('adminAnnouncementsPage.noCodes');
    if (failed) help = t('adminAnnouncementsPage.codesError');

    const expiry = (date: string | null) => date
        // The time keeps the date from moving a day back west of Greenwich.
        ? t('adminAnnouncementsPage.codeExpires', { date: new Date(`${date}T00:00:00`).toLocaleDateString(i18n.resolvedLanguage) })
        : t('adminAnnouncementsPage.codeNeverExpires');

    return (
        // Always empty: picking adds the code to the texts, and the same one can be picked again.
        <TextField select label={t('adminAnnouncementsPage.code')} helperText={help} error={failed} size="small" className="sm:w-xl" disabled={!codes?.length} value="" onChange={(e) => onPick(e.target.value)}>
            {(codes ?? []).map(({ id, code, percentage, uses_left, expires_on }) => (
                <MenuItem key={id} value={code}>{t('adminAnnouncementsPage.codeOption', { code, percentage, count: uses_left })}, {expiry(expires_on)}</MenuItem>
            ))}
        </TextField>
    );
}

export default CodePicker;

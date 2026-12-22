import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import { AppliedDiscount } from '../interfaces/Interfaces';

interface Props {
    applied: AppliedDiscount | null;
    onApply: (discount: AppliedDiscount) => void;
    onRemove: () => void;
}

/**
 * A box to type a discount code. "Apply code" only checks it and shows the discount: the code is used
 * up when the order is placed, so that leaving the page does not waste it.
 */
function DiscountCodeForm({ applied, onApply, onRemove }: Props) {
    const { t } = useTranslation();
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [checking, setChecking] = useState(false);

    const apply = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!code.trim() || checking) return;
        setError('');
        setChecking(true);
        try {
            const response = await apiFetch('/api/discount-codes/validate/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code }),
            });
            const data = await response.json().catch(() => null);
            if (response.ok) {
                onApply({ code: data.code, percentage: data.percentage });
                setCode('');
            } else if (response.status === 400) {
                setError(t('checkoutPage.invalidCode'));
            } else {
                setError(errorMessage(data, t('common.genericError')));
            }
        } catch {
            setError(t('common.serverError'));
        } finally {
            setChecking(false);
        }
    };

    if (applied) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Alert severity="success" className="grow py-0">
                    {t('checkoutPage.applied', { percentage: applied.percentage })}
                </Alert>
                <Button onClick={onRemove}>{t('checkoutPage.remove')}</Button>
            </div>
        );
    }

    return (
        <form onSubmit={apply} className="flex flex-col gap-2" aria-label={t('checkoutPage.discountTitle')}>
            <Typography variant="subtitle2" component="h2">{t('checkoutPage.discountTitle')}</Typography>
            <div className="flex gap-2">
                <TextField
                    size="small"
                    fullWidth
                    label={t('checkoutPage.discountLabel')}
                    value={code}
                    autoComplete="off"
                    onChange={(event) => setCode(event.target.value)}
                    slotProps={{ htmlInput: { maxLength: 50 } }}
                />
                <Button type="submit" variant="outlined" disabled={!code.trim() || checking} className="shrink-0">
                    {checking ? t('checkoutPage.applying') : t('checkoutPage.apply')}
                </Button>
            </div>
            {error && <Alert severity="error">{error}</Alert>}
        </form>
    );
}

export default DiscountCodeForm;

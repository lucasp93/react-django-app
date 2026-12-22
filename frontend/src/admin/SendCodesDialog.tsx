import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import TextField from '@mui/material/TextField';
import { apiFetch, errorMessage } from '../auth/api';
import { todayUtc } from './dates';
import { MAX_EMAIL_MESSAGE_LENGTH } from '../constants/app.constant';
import { Recipient, SendCodesResult } from '../interfaces/Interfaces';

const URL = '/api/discount-codes/';

/** Emails a single-use code, with an expiration date and a message, to each of the chosen users. */
function SendCodesDialog({ onClose, onSent }: { onClose: () => void; onSent: (result: SendCodesResult) => void }) {
    const { t, i18n } = useTranslation();
    const [users, setUsers] = useState<Recipient[]>([]);
    const [selected, setSelected] = useState<Recipient[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);

    useEffect(() => {
        let stale = false;
        (async () => {
            try {
                const response = await apiFetch(`${URL}recipients/`);
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setUsers(data);
                else setError(errorMessage(data, i18n.t('adminDiscountsPage.usersError')));
            } catch {
                if (!stale) setError(i18n.t('adminDiscountsPage.usersError'));
            } finally {
                if (!stale) setLoading(false);
            }
        })();
        return () => {
            stale = true;
        };
    }, [i18n]);

    const send = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setError('');
        setSending(true);
        try {
            const response = await apiFetch(`${URL}send/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    users: selected.map(({ id }) => id),
                    message: data.get('message'),
                    percentage: Number(data.get('percentage')),
                    expires_on: data.get('expires_on'),
                }),
            });
            const body = await response.json().catch(() => null);
            // With nothing sent the dialog stays open, to try again.
            if (response.ok && body.sent > 0) return onSent(body);
            setError(response.ok ? t('adminDiscountsPage.noneSent') : errorMessage(body, t('adminDiscountsPage.sendError')));
        } catch {
            setError(t('common.serverError'));
        }
        setSending(false);
    };

    const all = users.length > 0 && selected.length === users.length;

    return (
        <Dialog open onClose={sending ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="send-codes-title">
            <form onSubmit={send}>
                <DialogTitle id="send-codes-title">{t('adminDiscountsPage.sendTitle')}</DialogTitle>
                <DialogContent>
                    <div className="grid gap-4 pt-2">
                        <div>
                            <Autocomplete
                                multiple
                                disableCloseOnSelect
                                limitTags={3}
                                options={users}
                                value={selected}
                                loading={loading}
                                onChange={(_, value) => setSelected(value)}
                                getOptionLabel={(user) => user.username}
                                isOptionEqualToValue={(option, value) => option.id === value.id}
                                renderOption={({ key, ...props }, user, { selected: checked }) => (
                                    <li key={key} {...props}>
                                        <Checkbox checked={checked} size="small" />
                                        {user.username} ({user.email})
                                    </li>
                                )}
                                renderInput={(params) => <TextField {...params} label={t('adminDiscountsPage.users')} />}
                            />
                            <FormControlLabel
                                label={t('adminDiscountsPage.selectAll', { count: users.length })}
                                control={<Checkbox checked={all} indeterminate={!all && selected.length > 0} disabled={!users.length} onChange={() => setSelected(all ? [] : users)} />}
                            />
                        </div>
                        <TextField name="message" label={t('adminDiscountsPage.message')} helperText={t('adminDiscountsPage.messageHelp')} multiline minRows={4} required slotProps={{ htmlInput: { maxLength: MAX_EMAIL_MESSAGE_LENGTH } }} />
                        <div className="grid gap-4 sm:grid-cols-2">
                            <TextField name="percentage" label={t('adminDiscountsPage.percentage')} type="number" required defaultValue={10} slotProps={{ htmlInput: { min: 1, max: 100 } }} />
                            <TextField name="expires_on" label={t('adminDiscountsPage.expiresOn')} type="date" required slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: todayUtc() } }} />
                        </div>
                    </div>
                    {error && <Alert severity="error" className="mt-4">{error}</Alert>}
                </DialogContent>
                <DialogActions className="px-6 pb-4">
                    <Button onClick={onClose} disabled={sending}>{t('common.cancel')}</Button>
                    <Button type="submit" variant="contained" disabled={sending || !selected.length}>
                        {sending ? t('common.sending') : t('adminDiscountsPage.send')}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

export default SendCodesDialog;

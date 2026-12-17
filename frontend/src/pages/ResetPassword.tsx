import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../auth/api';

/** Asks for the email to send the link that changes the password, forgotten or not. */
function ResetPassword() {
    const { t } = useTranslation();
    const { user, loading } = useAuth();
    const [error, setError] = useState('');
    const [sent, setSent] = useState('');
    const [sending, setSending] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const email = new FormData(event.currentTarget).get('email');
        setError('');
        setSending(true);
        try {
            const response = await fetch('/api/auth/password-reset/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });
            const data = await response.json().catch(() => null);
            if (response.ok) setSent(data?.detail ?? t('resetPasswordPage.sent'));
            else setError(errorMessage(data, t('resetPasswordPage.sendError')));
        } catch {
            setError(t('common.serverError'));
        } finally {
            setSending(false);
        }
    };

    // The field reads its first value once, so the account has to be known first.
    if (loading) return <CircularProgress />;

    return (
        <Paper component="form" onSubmit={handleSubmit} className="w-full max-w-md rounded-lg p-6 shadow-md sm:p-8">
            <div className="flex flex-col gap-4">
                <Typography variant="h5" component="h1">{t('resetPasswordPage.title')}</Typography>
                {sent ? (
                    <>
                        <Alert severity="success">{sent}</Alert>
                        <Typography variant="body2" className="text-gray-600">
                            {t('resetPasswordPage.checkSpam')}
                        </Typography>
                        {/* The key keeps React from turning it into the submit button during the click. */}
                        <Button key="again" onClick={() => setSent('')}>{t('resetPasswordPage.sendAnother')}</Button>
                    </>
                ) : (
                    <>
                        <Typography variant="body2" className="text-gray-600">
                            {t('resetPasswordPage.instructions')}
                        </Typography>
                        {error && <Alert severity="error">{error}</Alert>}
                        <TextField
                            // A new field when the session closes, so that it forgets that account's email.
                            key={user?.id ?? 'guest'}
                            label={t('resetPasswordPage.email')}
                            name="email"
                            type="email"
                            autoComplete="email"
                            defaultValue={user?.email ?? ''}
                            autoFocus
                            required
                            fullWidth
                        />
                        <Button key="send" type="submit" variant="contained" disabled={sending} fullWidth>
                            {sending ? t('common.sending') : t('resetPasswordPage.sendLink')}
                        </Button>
                    </>
                )}
                {!user && (
                    <Typography variant="body2" className="text-center">
                        <Link component={RouterLink} to="/login">{t('resetPasswordPage.backToLogin')}</Link>
                    </Typography>
                )}
            </div>
        </Paper>
    );
}

export default ResetPassword;

import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../auth/api';
import PasswordField from '../components/PasswordField';
import { ResetPasswordFieldErrors } from '../interfaces/Interfaces';

/** Where the emailed link leads, to choose the new password. */
function ResetConfirmPassword() {
    const { t } = useTranslation();
    const { logout } = useAuth();
    const navigate = useNavigate();
    const { hash } = useLocation();
    const [errors, setErrors] = useState<ResetPasswordFieldErrors>({});
    const [saving, setSaving] = useState(false);

    // After the #, so that it reaches neither the logs of the servers nor other sites.
    const params = new URLSearchParams(hash.slice(1));
    const uid = params.get('uid');
    const token = params.get('token');

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const password = form.get('password');
        if (password !== form.get('confirmPassword')) {
            setErrors({ confirmPassword: t('common.passwordsDoNotMatch') });
            return;
        }

        setErrors({});
        setSaving(true);
        try {
            const response = await fetch('/api/auth/password-reset/confirm/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid, token, password }),
            });
            if (response.ok) {
                // The login page sends away whoever has a session, and the server has just closed it.
                logout();
                navigate('/login', { replace: true, state: { passwordChanged: true } });
                return;
            }
            const data = await response.json().catch(() => null);
            setErrors(
                data?.password
                    ? { password: [data.password].flat().join(' ') }
                    : { form: errorMessage(data, t('resetConfirmPasswordPage.error')) },
            );
        } catch {
            setErrors({ form: t('common.serverError') });
        } finally {
            setSaving(false);
        }
    };

    const askForAnother = (
        <Typography variant="body2" className="text-center">
            <Link component={RouterLink} to="/reset-password">{t('resetConfirmPasswordPage.askNewLink')}</Link>
        </Typography>
    );

    if (!uid || !token) {
        return (
            <Paper className="flex w-full max-w-md flex-col gap-4 rounded-lg p-6 shadow-md sm:p-8">
                <Typography variant="h5" component="h1">{t('resetConfirmPasswordPage.title')}</Typography>
                <Alert severity="error">{t('resetConfirmPasswordPage.incompleteLink')}</Alert>
                {askForAnother}
            </Paper>
        );
    }

    return (
        <Paper component="form" onSubmit={handleSubmit} className="w-full max-w-md rounded-lg p-6 shadow-md sm:p-8">
            <div className="flex flex-col gap-4">
                <Typography variant="h5" component="h1">{t('resetConfirmPasswordPage.title')}</Typography>
                {errors.form && <Alert severity="error">{errors.form}</Alert>}
                <PasswordField
                    label={t('resetConfirmPasswordPage.newPassword')}
                    name="password"
                    autoComplete="new-password"
                    error={Boolean(errors.password)}
                    helperText={errors.password}
                    autoFocus
                    required
                    fullWidth
                />
                <PasswordField
                    label={t('resetConfirmPasswordPage.confirmNewPassword')}
                    name="confirmPassword"
                    autoComplete="new-password"
                    error={Boolean(errors.confirmPassword)}
                    helperText={errors.confirmPassword}
                    required
                    fullWidth
                />
                <Button type="submit" variant="contained" disabled={saving} fullWidth>
                    {saving ? t('common.saving') : t('resetConfirmPasswordPage.submit')}
                </Button>
                {errors.form && askForAnother}
            </div>
        </Paper>
    );
}

export default ResetConfirmPassword;

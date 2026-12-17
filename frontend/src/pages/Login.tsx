import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, Navigate, useLocation } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import PasswordField from '../components/PasswordField';

function Login() {
    const { t } = useTranslation();
    const { user, loading, login } = useAuth();
    const location = useLocation();
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const from: string = location.state?.from ?? '/';
    const justRegistered: boolean = location.state?.registered ?? false;
    const passwordChanged: boolean = location.state?.passwordChanged ?? false;

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError('');
        setSubmitting(true);
        try {
            await login(String(form.get('identifier')), String(form.get('password')));
        } catch (err) {
            setError(err instanceof Error ? err.message : t('loginPage.error'));
        } finally {
            setSubmitting(false);
        }
    };

    if (!loading && user) return <Navigate to={from} replace />;

    return (
        <Paper component="form" onSubmit={handleSubmit} className="w-full max-w-md rounded-lg p-6 shadow-md sm:p-8">
            <div className="flex flex-col gap-4">
                <Typography variant="h5" component="h1">{t('loginPage.title')}</Typography>
                {justRegistered && <Alert severity="success">{t('loginPage.accountCreated')}</Alert>}
                {passwordChanged && !error && <Alert severity="success">{t('loginPage.passwordChanged')}</Alert>}
                {error && <Alert severity="error">{error}</Alert>}
                <TextField label={t('loginPage.identifier')} name="identifier" autoComplete="username" autoFocus required fullWidth />
                <PasswordField label={t('loginPage.password')} name="password" autoComplete="current-password" required fullWidth />
                <Typography variant="body2" className="text-right">
                    <Link component={RouterLink} to="/reset-password">{t('loginPage.forgotPassword')}</Link>
                </Typography>
                <Button type="submit" variant="contained" disabled={submitting} fullWidth>{t('loginPage.submit')}</Button>
                <Typography variant="body2" className="text-center">
                    {t('loginPage.noAccount')}{' '}
                    <Link component={RouterLink} to="/register" state={{ from }}>{t('loginPage.signUp')}</Link>
                </Typography>
            </div>
        </Paper>
    );
}

export default Login;

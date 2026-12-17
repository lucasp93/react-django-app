import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../auth/api';
import i18n from '../i18n';
import PasswordField from '../components/PasswordField';
import { RegisterFieldErrors } from '../interfaces/Interfaces';
import { REGISTER_API_FIELDS } from '../constants/app.constant';

/** Puts each API error in its field, and those that belong to none above the form. */
function toFormErrors(data: unknown): RegisterFieldErrors {
    const errors: RegisterFieldErrors = {};
    const others: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(data && typeof data === 'object' ? data : {})) {
        if (REGISTER_API_FIELDS.includes(field)) errors[field] = [value].flat().map(String);
        else others[field] = value;
    }
    if (Object.keys(others).length || !Object.keys(errors).length) {
        errors.form = [errorMessage(others, i18n.t('registerPage.error'))];
    }
    return errors;
}

function Register() {
    const { t } = useTranslation();
    const { user, loading } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [errors, setErrors] = useState<RegisterFieldErrors>({});
    const [submitting, setSubmitting] = useState(false);

    const from: string = location.state?.from ?? '/';

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        if (form.get('password') !== form.get('confirmPassword')) {
            setErrors({ confirmPassword: [t('common.passwordsDoNotMatch')] });
            return;
        }

        setErrors({});
        setSubmitting(true);
        try {
            const response = await fetch('/api/auth/register/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: form.get('username'),
                    email: form.get('email'),
                    password: form.get('password'),
                }),
            });
            if (response.ok) {
                navigate('/login', { state: { registered: true, from } });
                return;
            }
            setErrors(toFormErrors(await response.json().catch(() => null)));
        } catch {
            setErrors({ form: [t('common.serverError')] });
        } finally {
            setSubmitting(false);
        }
    };

    if (!loading && user) return <Navigate to="/" replace />;

    const fieldProps = (name: string) => ({
        name,
        error: Boolean(errors[name]),
        helperText: errors[name]?.join(' '),
    });

    return (
        <Paper component="form" onSubmit={handleSubmit} className="w-full max-w-md rounded-lg p-6 shadow-md sm:p-8">
            <div className="flex flex-col gap-4">
                <Typography variant="h5" component="h1">{t('registerPage.title')}</Typography>
                {errors.form && <Alert severity="error">{errors.form.join(' ')}</Alert>}
                <TextField label={t('registerPage.username')} autoComplete="username" autoFocus required fullWidth {...fieldProps('username')} />
                <TextField label={t('registerPage.email')} type="email" autoComplete="email" required fullWidth {...fieldProps('email')} />
                <PasswordField label={t('registerPage.password')} autoComplete="new-password" required fullWidth {...fieldProps('password')} />
                <PasswordField label={t('registerPage.confirmPassword')} autoComplete="new-password" required fullWidth {...fieldProps('confirmPassword')} />
                <Button type="submit" variant="contained" disabled={submitting} fullWidth>{t('registerPage.submit')}</Button>
                <Typography variant="body2" className="text-center">
                    {t('registerPage.haveAccount')}{' '}
                    <Link component={RouterLink} to="/login" state={{ from }}>{t('registerPage.logIn')}</Link>
                </Typography>
            </div>
        </Paper>
    );
}

export default Register;

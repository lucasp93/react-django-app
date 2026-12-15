import { FormEvent, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../auth/api';
import PasswordField from '../components/PasswordField';

type FieldErrors = { form?: string; password?: string; confirmPassword?: string };

/** Where the emailed link leads, to choose the new password. */
function ResetConfirmPassword() {
    const { logout } = useAuth();
    const navigate = useNavigate();
    const { hash } = useLocation();
    const [errors, setErrors] = useState<FieldErrors>({});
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
            setErrors({ confirmPassword: 'Passwords do not match.' });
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
                    : { form: errorMessage(data, 'Could not change the password. Please try again.') },
            );
        } catch {
            setErrors({ form: 'Could not reach the server. Please try again.' });
        } finally {
            setSaving(false);
        }
    };

    const askForAnother = (
        <Typography variant="body2" className="text-center">
            <Link component={RouterLink} to="/reset-password">Ask for a new link</Link>
        </Typography>
    );

    if (!uid || !token) {
        return (
            <Paper className="flex w-full max-w-md flex-col gap-4 rounded-lg p-6 shadow-md sm:p-8">
                <Typography variant="h5" component="h1">Choose a new password</Typography>
                <Alert severity="error">This link is not complete. Open it from the email, or ask for a new one.</Alert>
                {askForAnother}
            </Paper>
        );
    }

    return (
        <Paper component="form" onSubmit={handleSubmit} className="w-full max-w-md rounded-lg p-6 shadow-md sm:p-8">
            <div className="flex flex-col gap-4">
                <Typography variant="h5" component="h1">Choose a new password</Typography>
                {errors.form && <Alert severity="error">{errors.form}</Alert>}
                <PasswordField
                    label="New password"
                    name="password"
                    autoComplete="new-password"
                    error={Boolean(errors.password)}
                    helperText={errors.password}
                    autoFocus
                    required
                    fullWidth
                />
                <PasswordField
                    label="Confirm new password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    error={Boolean(errors.confirmPassword)}
                    helperText={errors.confirmPassword}
                    required
                    fullWidth
                />
                <Button type="submit" variant="contained" disabled={saving} fullWidth>
                    {saving ? 'Saving...' : 'Change password'}
                </Button>
                {errors.form && askForAnother}
            </div>
        </Paper>
    );
}

export default ResetConfirmPassword;

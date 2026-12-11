import { FormEvent, useState } from 'react';
import { Link as RouterLink, Navigate, useLocation } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../auth/AuthContext';

function Login() {
    const { user, loading, login } = useAuth();
    const location = useLocation();
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const from: string = location.state?.from ?? '/';
    const justRegistered: boolean = location.state?.registered ?? false;

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError('');
        setSubmitting(true);
        try {
            await login(String(form.get('identifier')), String(form.get('password')));
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not log in.');
        } finally {
            setSubmitting(false);
        }
    };

    if (!loading && user) return <Navigate to={from} replace />;

    return (
        <Paper component="form" onSubmit={handleSubmit} className="w-full max-w-md rounded-lg p-6 shadow-md sm:p-8">
            <div className="flex flex-col gap-4">
                <Typography variant="h5" component="h1">Log in</Typography>
                {justRegistered && <Alert severity="success">Account created. You can log in now.</Alert>}
                {error && <Alert severity="error">{error}</Alert>}
                <TextField label="Username or email" name="identifier" autoComplete="username" autoFocus required fullWidth />
                <TextField label="Password" name="password" type="password" autoComplete="current-password" required fullWidth />
                <Button type="submit" variant="contained" disabled={submitting} fullWidth>Log in</Button>
                <Typography variant="body2" className="text-center">
                    Don't have an account?{' '}
                    <Link component={RouterLink} to="/register" state={{ from }}>Sign up</Link>
                </Typography>
            </div>
        </Paper>
    );
}

export default Login;

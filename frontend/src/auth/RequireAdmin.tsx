import { Navigate, Outlet, useLocation } from 'react-router-dom';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useAuth } from './AuthContext';

/** Route guard for admin pages. The API enforces the same rule on its side. */
function RequireAdmin() {
    const { user, loading, isAdmin } = useAuth();
    const location = useLocation();

    if (loading) return <CircularProgress />;
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    if (!isAdmin) {
        return (
            <Typography variant="h6" role="alert">
                You need an admin account to access this page.
            </Typography>
        );
    }
    return <Outlet />;
}

export default RequireAdmin;

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import CircularProgress from '@mui/material/CircularProgress';
import { useAuth } from './AuthContext';

/** Route guard for pages that need an account, whatever its role. */
function RequireLogin() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <CircularProgress />;
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    return <Outlet />;
}

export default RequireLogin;

import { BrowserRouter } from 'react-router-dom';
import { CssBaseline } from '@mui/material';
import UserNavRouter from '../routes/UserNavRouter';

function UserPage() {
    return (
        // < CssBaseline />
        <UserNavRouter />
    )
}

export default UserPage;
import { Container } from '@mui/material';
import UserList from '../pages/UserList';

function NavRouter() {
    return (
        <Container sx={{ mt: 2 }}>            
            <UserList />
        </Container>
    )
}

export default NavRouter;
import { Routes, Route, Link } from 'react-router-dom';
import { AppBar, Toolbar, Typography, Button, Container } from '@mui/material';
import Home from '../pages/Home';

function NavRouter() {
    return (
        <>
            <AppBar position='static'>
                <Toolbar>
                    <Typography variant='h6' sx={{ flexGrow: 1 }}>
                        User Manager
                    </Typography>
                    <Button color='inherit' component={Link} to='/'>List</Button>
                    <Button color='inherit' component={Link} to='/create'>Create</Button>
                </Toolbar>
            </AppBar>

            <Container sx={{ mt: 4 }}>
                <Routes>
                    <Route path='/' element={<Home/>} />
                    {/* <Route path='/create' element={<UserCreate />} />
                    <Route path='/edit/:id' element={<UserEdit />} /> */}
                </Routes>
            </Container>
        </>
    )
}

export default NavRouter;
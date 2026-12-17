import { Routes, Route, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppBar, Toolbar, Typography, Button, Container } from '@mui/material';
import Home from '../pages/Home';

function NavRouter() {
    const { t } = useTranslation();
    return (
        <>
            <AppBar position='static'>
                <Toolbar>
                    <Typography variant='h6' sx={{ flexGrow: 1 }}>
                        {t('appNavRouter.title')}
                    </Typography>
                    <Button color='inherit' component={Link} to='/'>{t('appNavRouter.list')}</Button>
                    <Button color='inherit' component={Link} to='/create'>{t('appNavRouter.create')}</Button>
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
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuIcon from '@mui/icons-material/Menu';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import MenuItem from '@mui/material/MenuItem';
import CameraIcon from '@mui/icons-material/Camera';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { useAuth } from '../auth/AuthContext';
import CartButton from '../cart/CartButton';
import LanguageSelector from './LanguageSelector';
import { NavPage } from '../interfaces/Interfaces';
import { optionLabel, useSettings } from '../settings/settingsStore';
import { ADMIN_MENU_OPTIONS, CLIENT_MENU_OPTIONS, LOGIN_OPTION, LOGOUT_OPTION, NAV_MENU_CLOSE_DELAY_MS, NAV_PAGES } from '../constants/app.constant';

const NavMenu = ({ page }: { page: NavPage }) => {
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const closeTimer = React.useRef<number | undefined>(undefined);
    const navigate = useNavigate();
    const { t } = useTranslation();

    const cancelClose = () => window.clearTimeout(closeTimer.current);

    const scheduleClose = () => {
        cancelClose();
        closeTimer.current = window.setTimeout(() => setAnchorEl(null), NAV_MENU_CLOSE_DELAY_MS);
    };

    React.useEffect(() => () => window.clearTimeout(closeTimer.current), []);

    const handleOpen = (event: React.MouseEvent<HTMLElement>) => {
        if (page.items) setAnchorEl(event.currentTarget);
    };

    const handleClose = () => setAnchorEl(null);

    const handleNavigate = (targetPath: string) => {
        handleClose();
        navigate(targetPath);
    };

    return (
        // The submenu is portaled, but React still fires these for it as a child of this div.
        <div onMouseEnter={cancelClose} onMouseLeave={scheduleClose}>
            <Button
                onMouseEnter={handleOpen}
                // Touch screens and keyboards have no hover: open the submenu on click too.
                onClick={(event) => (page.items ? handleOpen(event) : handleNavigate(page.path))}
                endIcon={page.items ? <KeyboardArrowDownIcon /> : null}
                className="normal-case text-white"
            >
                {t(page.label)}
            </Button>
            {page.items && (
                <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={handleClose}
                    className="pointer-events-none"
                    slotProps={{
                        paper: {
                            className: 'pointer-events-auto mt-1'
                        },
                        backdrop: { className: 'hidden' }
                    }}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                >
                    {page.items.map((item) => (
                        <MenuItem
                            key={item.label}
                            onClick={() => handleNavigate(item.path)}
                        >
                            {item.text ?? t(item.label)}
                        </MenuItem>
                    ))}
                </Menu>
            )}
        </div>
    );
};

function NavBar() {
    const [anchorElNav, setAnchorElNav] = React.useState<null | HTMLElement>(null);
    const [anchorElUser, setAnchorElUser] = React.useState<null | HTMLElement>(null);
    const navigate = useNavigate();
    const { user, isAdmin, logout } = useAuth();
    const location = useLocation();
    const loggingOut = React.useRef(false);
    const { t } = useTranslation();

    // The portfolio lists the album types of the settings.
    const { album_types: types } = useSettings();
    const pages: NavPage[] = NAV_PAGES.map((page) => (page.path === '/portfolio'
        ? { ...page, items: types.map(({ value }) => ({ label: value, text: optionLabel(types, value), path: `/portfolio/${value}` })) }
        : page));

    // Log out once home is shown: on a private page, the route guard would go to the login instead.
    React.useEffect(() => {
        if (!loggingOut.current) return;
        loggingOut.current = false;
        logout();
    }, [location, logout]);

    const settings = !user
        ? [LOGIN_OPTION]
        // Admins only manage the app, so they get the admin pages instead of the client ones.
        : [...(isAdmin ? ADMIN_MENU_OPTIONS : CLIENT_MENU_OPTIONS), LOGOUT_OPTION];

    const handleOpenNavMenu = (event: React.MouseEvent<HTMLElement>) => setAnchorElNav(event.currentTarget);
    const handleOpenUserMenu = (event: React.MouseEvent<HTMLElement>) => setAnchorElUser(event.currentTarget);
    const handleCloseNavMenu = () => setAnchorElNav(null);
    const handleCloseUserMenu = () => setAnchorElUser(null);

    return (
        <div className="mx-auto w-full max-w-384 px-3 pt-3 sm:px-6 sm:pt-4">
            <AppBar position="static" className="rounded-lg shadow-lg">
                <Toolbar className="px-3 sm:px-5">
                    <IconButton component={Link} to="/" aria-label={t('navBar.home')} color="inherit" className="mr-1">
                        <CameraIcon />
                    </IconButton>
                    {/* <Typography
                        variant="h6"
                        component="div"
                        onClick={() => navigate('/')}
                        sx={{ mr: 2, display: { xs: 'none', md: 'flex' }, fontFamily: 'monospace', fontWeight: 700, letterSpacing: '.3rem', color: 'inherit', textDecoration: 'none', cursor: 'pointer' }}>
                        Home
                    </Typography> */}

                    <div className="flex grow md:hidden">
                        <IconButton size="large" aria-label={t('navBar.openMenu')} onClick={handleOpenNavMenu} color="inherit"><MenuIcon /></IconButton>
                        <Menu anchorEl={anchorElNav} open={Boolean(anchorElNav)} onClose={handleCloseNavMenu} className="md:hidden">
                            {/* No hover submenus on phones: list their items directly. */}
                            {pages.flatMap<NavPage>((page) => page.items ?? [page]).map((page) => (
                                <MenuItem key={page.label} onClick={() => { handleCloseNavMenu(); navigate(page.path); }}>
                                    {page.text ?? t(page.label)}
                                </MenuItem>
                            ))}
                        </Menu>
                    </div>

                    <div className="hidden grow md:flex">
                        {pages.map((page) => (
                            <NavMenu key={page.label} page={page} />
                        ))}
                    </div>

                    <div className="flex items-center gap-3">
                        <CartButton />
                        <LanguageSelector />
                        <Tooltip title={t('navBar.openSettings')}>
                            <IconButton onClick={handleOpenUserMenu} className="p-0">
                                <Avatar alt={user?.username ?? t('navBar.guest')}>{user?.username.charAt(0).toUpperCase()}</Avatar>
                            </IconButton>
                        </Tooltip>
                        <Menu className="mt-12" anchorEl={anchorElUser} open={Boolean(anchorElUser)} onClose={handleCloseUserMenu} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
                            {settings.map((setting) => (
                                <MenuItem key={setting.label} onClick={() => {
                                    handleCloseUserMenu();
                                    if (setting === LOGOUT_OPTION) {
                                        loggingOut.current = true;
                                        navigate('/');
                                    } else {
                                        navigate(setting.path);
                                    }
                                }}>
                                    {t(setting.label)}
                                </MenuItem>
                            ))}
                        </Menu>
                    </div>
                </Toolbar>
            </AppBar>
        </div>
    );
}

export default NavBar;
import * as React from 'react';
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

// 1. FIXED DATA STRUCTURE: Items are now objects with labels and paths
const pages = [
    {
        label: 'Portfolio',
        path: '/portfolio',
        items: [
            { label: 'Wedding', path: '/portfolio/wedding' },
            { label: 'Birthday', path: '/portfolio/birthday' },
            { label: 'Family', path: '/portfolio/family' }
        ]
    },
    {
        label: 'Info',
        path: '/info',
        items: [
            { label: 'Experiences', path: '/info/experiences' },
            { label: 'Testimonials', path: '/info/testimonials' }
        ]
    },
    { label: 'About Me', path: '/about-me' },
    { label: 'Contact', path: '/contact' }
];

// Grace period for the pointer to cross the gap between a nav button and its submenu.
const CLOSE_DELAY_MS = 150;

const NavMenu = ({ page }: { page: typeof pages[0] }) => {
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const closeTimer = React.useRef<number | undefined>(undefined);
    const navigate = useNavigate();

    const cancelClose = () => window.clearTimeout(closeTimer.current);

    const scheduleClose = () => {
        cancelClose();
        closeTimer.current = window.setTimeout(() => setAnchorEl(null), CLOSE_DELAY_MS);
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
                {page.label}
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
                            {item.label}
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

    // Log out once home is shown: on a private page, the route guard would go to the login instead.
    React.useEffect(() => {
        if (!loggingOut.current) return;
        loggingOut.current = false;
        logout();
    }, [location, logout]);

    const settings = !user
        ? ['Login']
        // Admins only manage the app, so they get the admin pages instead of the client ones.
        : [...(isAdmin ? ['Users', 'Albums', 'Photos', 'Orders', 'Statistics'] : ['My orders', 'Favorites']), 'Logout'];

    const handleOpenNavMenu = (event: React.MouseEvent<HTMLElement>) => setAnchorElNav(event.currentTarget);
    const handleOpenUserMenu = (event: React.MouseEvent<HTMLElement>) => setAnchorElUser(event.currentTarget);
    const handleCloseNavMenu = () => setAnchorElNav(null);
    const handleCloseUserMenu = () => setAnchorElUser(null);

    return (
        <div className="mx-auto w-full max-w-384 px-3 pt-3 sm:px-6 sm:pt-4">
            <AppBar position="static" className="rounded-lg shadow-lg">
                <Toolbar className="px-3 sm:px-5">
                    <IconButton component={Link} to="/" aria-label="Home" color="inherit" className="mr-1">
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
                        <IconButton size="large" aria-label="Open menu" onClick={handleOpenNavMenu} color="inherit"><MenuIcon /></IconButton>
                        <Menu anchorEl={anchorElNav} open={Boolean(anchorElNav)} onClose={handleCloseNavMenu} className="md:hidden">
                            {/* No hover submenus on phones: list their items directly. */}
                            {pages.flatMap((page) => page.items ?? [page]).map((page) => (
                                <MenuItem key={page.label} onClick={() => { handleCloseNavMenu(); navigate(page.path); }}>
                                    {page.label}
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
                        <Tooltip title="Open settings">
                            <IconButton onClick={handleOpenUserMenu} className="p-0">
                                <Avatar alt={user?.username ?? 'Guest'}>{user?.username.charAt(0).toUpperCase()}</Avatar>
                            </IconButton>
                        </Tooltip>
                        <Menu className="mt-12" anchorEl={anchorElUser} open={Boolean(anchorElUser)} onClose={handleCloseUserMenu} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
                            {settings.map((setting) => (
                                <MenuItem key={setting} onClick={() => {
                                    handleCloseUserMenu();
                                    if (setting === 'Users') navigate('/admin/users');
                                    if (setting === 'Albums') navigate('/admin/albums');
                                    if (setting === 'Photos') navigate('/admin/photos');
                                    if (setting === 'Orders') navigate('/admin/orders');
                                    if (setting === 'Statistics') navigate('/admin/statistics');
                                    if (setting === 'My orders') navigate('/orders');
                                    if (setting === 'Favorites') navigate('/favorites');
                                    if (setting === 'Login') navigate('/login');
                                    if (setting === 'Logout') {
                                        loggingOut.current = true;
                                        navigate('/');
                                    }
                                }}>
                                    {setting}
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
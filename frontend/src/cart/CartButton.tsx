import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Badge from '@mui/material/Badge';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import MuiLink from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBagOutlined';
import { useCart } from './CartContext';
import { CartItems, CartTotal } from './CartItems';
import { CART_LINK_CLASS } from '../constants/app.constant';

/** Header icon with the number of photos in the cart, and the drawer it opens. */
function CartButton() {
    const { t } = useTranslation();
    const { count } = useCart();
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <>
            <Tooltip title={t('cartButton.openCart')}>
                <IconButton color="inherit" aria-label={t('cartButton.openCartCount', { count })} onClick={() => setOpen(true)}>
                    <Badge badgeContent={count} color="error"><ShoppingBagIcon /></Badge>
                </IconButton>
            </Tooltip>
            <Drawer
                anchor="right"
                open={open}
                onClose={close}
                slotProps={{ paper: { className: 'w-full sm:w-96', 'aria-label': t('cartButton.cart'), role: 'dialog' } }}
            >
                <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
                    <Typography variant="h6" component="h2">{t('cartButton.title')}</Typography>
                    <IconButton aria-label={t('cartButton.closeCart')} onClick={close}><CloseIcon /></IconButton>
                </div>
                <div className="grow overflow-y-auto px-4"><CartItems /></div>
                <div className="flex flex-col gap-3 border-t border-gray-200 p-4">
                    <CartTotal />
                    {/* Links instead of buttons, so that long translations fit on one line. */}
                    <div className="flex items-center justify-between gap-4">
                        {/* Only closes the drawer, so it is a button that looks like a link. */}
                        <MuiLink component="button" type="button" underline="none" color="inherit" onClick={close} className={CART_LINK_CLASS}>
                            <ChevronLeftIcon fontSize="small" />{t('common.keepShopping')}
                        </MuiLink>
                        {count > 0 && (
                            <MuiLink component={Link} to="/checkout" underline="none" color="inherit" onClick={close} className={`${CART_LINK_CLASS} font-medium`}>
                                {t('cartButton.checkout')}<ChevronRightIcon fontSize="small" />
                            </MuiLink>
                        )}
                    </div>
                </div>
            </Drawer>
        </>
    );
}

export default CartButton;

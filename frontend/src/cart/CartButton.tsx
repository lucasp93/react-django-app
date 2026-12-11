import { useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '@mui/material/Badge';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBagOutlined';
import { useCart } from './CartContext';
import { CartItems, CartTotal } from './CartItems';

/** Header icon with the number of photos in the cart, and the drawer it opens. */
function CartButton() {
    const { count } = useCart();
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <>
            <Tooltip title="Open cart">
                <IconButton color="inherit" aria-label={`Open cart, ${count} photos`} onClick={() => setOpen(true)}>
                    <Badge badgeContent={count} color="error"><ShoppingBagIcon /></Badge>
                </IconButton>
            </Tooltip>
            <Drawer
                anchor="right"
                open={open}
                onClose={close}
                slotProps={{ paper: { className: 'w-full sm:w-96', 'aria-label': 'Cart', role: 'dialog' } }}
            >
                <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
                    <Typography variant="h6" component="h2">Your cart</Typography>
                    <IconButton aria-label="Close cart" onClick={close}><CloseIcon /></IconButton>
                </div>
                <div className="grow overflow-y-auto px-4"><CartItems /></div>
                <div className="flex flex-col gap-3 border-t border-gray-200 p-4">
                    <CartTotal />
                    <div className="flex gap-2">
                        <Button variant="outlined" onClick={close} className="flex-1">Keep shopping</Button>
                        {count > 0 && (
                            <Button variant="contained" component={Link} to="/checkout" onClick={close} className="flex-1">
                                Checkout
                            </Button>
                        )}
                    </div>
                </div>
            </Drawer>
        </>
    );
}

export default CartButton;

import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import RemoveIcon from '@mui/icons-material/Remove';
import { formatPrice, useCart } from './CartContext';
import { formatPrint } from './formatPrint';
import { useSettings } from '../settings/settingsStore';

/** The photos in the cart. Shared by the drawer and the checkout page. */
export function CartItems() {
    const { t } = useTranslation();
    const { items, prices, pricesError, setQuantity } = useCart();
    const { max_quantity: maxQuantity } = useSettings();

    if (items.length === 0) {
        return <Typography className="py-8 text-center text-gray-600">{t('cartItems.empty')}</Typography>;
    }

    return (
        <>
            {pricesError && <Alert severity="error">{pricesError}</Alert>}
            <ul className="divide-y divide-gray-200">
                {items.map((item) => {
                    const print = formatPrint(t, item.size, item.orientation);
                    const label = `${item.name}, ${print}`;
                    const price = prices?.get(item.size);
                    return (
                        <li key={`${item.photoId}|${item.size}|${item.orientation}`} aria-label={label} className="flex gap-3 py-3">
                            <img src={item.url} alt="" className="size-20 shrink-0 rounded-lg bg-gray-200 object-cover" />
                            <div className="flex min-w-0 grow flex-col justify-between">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate font-medium">{item.name}</p>
                                        <p className="text-sm text-gray-600">
                                            {print}{price !== undefined && ` · ${formatPrice(price)}`}
                                        </p>
                                    </div>
                                    <IconButton size="small" aria-label={t('cartItems.remove', { item: label })} onClick={() => setQuantity(item, 0)}>
                                        <DeleteOutlineIcon fontSize="small" />
                                    </IconButton>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1">
                                        <IconButton
                                            size="small"
                                            aria-label={t('cartItems.decrease', { item: label })}
                                            disabled={item.quantity <= 1}
                                            onClick={() => setQuantity(item, item.quantity - 1)}
                                        >
                                            <RemoveIcon fontSize="small" />
                                        </IconButton>
                                        <span className="min-w-6 text-center tabular-nums">{item.quantity}</span>
                                        <IconButton
                                            size="small"
                                            aria-label={t('cartItems.increase', { item: label })}
                                            disabled={item.quantity >= maxQuantity}
                                            onClick={() => setQuantity(item, item.quantity + 1)}
                                        >
                                            <AddIcon fontSize="small" />
                                        </IconButton>
                                    </div>
                                    {price !== undefined && (
                                        <span className="font-medium tabular-nums">{formatPrice(price * item.quantity)}</span>
                                    )}
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}

export function CartTotal() {
    const { t } = useTranslation();
    const { prices, total } = useCart();
    return (
        <div className="flex justify-between text-lg font-medium">
            <span>{t('common.total')}</span>
            <span className="tabular-nums">{prices ? formatPrice(total) : '–'}</span>
        </div>
    );
}

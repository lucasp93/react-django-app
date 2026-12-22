import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { formatPrice } from '../cart/CartContext';
import { formatPrint } from '../cart/formatPrint';
import { dataGridLocaleText } from '../admin/dataGridLocale';
import { orderStatuses } from './orderStatus';
import { Order, OrderStatus, OrdersTableProps, Translate } from '../interfaces/Interfaces';

const pad = (value: number) => String(value).padStart(2, '0');

/** dd/mm/yyyy hh:mm:00, in the local time zone. The seconds are not shown: they are always 00. */
const formatDate = (iso: string) => {
    const date = new Date(iso);
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
};

const clientColumns = (t: Translate): GridColDef<Order>[] => [
    { field: 'first_name', headerName: t('ordersTable.name'), flex: 1, minWidth: 110 },
    { field: 'last_name', headerName: t('ordersTable.lastName'), flex: 1, minWidth: 110 },
    { field: 'email', headerName: t('ordersTable.email'), flex: 1.5, minWidth: 180 },
    { field: 'phone', headerName: t('ordersTable.phone'), width: 130 },
];

function StatusLabel({ status }: { status: OrderStatus }) {
    const { t } = useTranslation();
    const { label, color } = orderStatuses(t).find(({ value }) => value === status)!;
    return (
        <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
            {label}
        </span>
    );
}

function OrderDialog({ order, onClose }: { order: Order; onClose: () => void }) {
    const { t } = useTranslation();
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="order-title">
            <DialogTitle id="order-title">{order.number}</DialogTitle>
            <DialogContent>
                <div className="mb-2 text-sm text-gray-600 wrap-anywhere">
                    <p>{order.first_name} {order.last_name}</p>
                    <p>{order.email} · {order.phone}</p>
                    <p>{formatDate(order.created_at)}</p>
                    <p><StatusLabel status={order.status} /></p>
                </div>
                <ul className="divide-y divide-gray-200">
                    {order.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 py-3">
                            <img src={item.photo_url} alt="" className="size-14 shrink-0 rounded-lg bg-gray-200 object-cover" />
                            <div className="min-w-0 grow">
                                <p className="truncate font-medium">{item.photo_name}</p>
                                <p className="text-sm text-gray-600">
                                    {formatPrint(t, item.size, item.orientation)} · {item.quantity} × {formatPrice(Number(item.unit_price))}
                                </p>
                            </div>
                            <span className="tabular-nums">{formatPrice(Number(item.subtotal))}</span>
                        </li>
                    ))}
                </ul>
                {order.discount_code && (
                    <div className="flex flex-col gap-1 border-t border-gray-200 pt-3 text-sm text-gray-700">
                        <div className="flex justify-between"><span>{t('ordersTable.subtotal')}</span><span className="tabular-nums">{formatPrice(Number(order.subtotal))}</span></div>
                        <div className="flex justify-between">
                            <span>{t('ordersTable.discount', { percentage: order.discount_percent })}</span>
                            <span className="tabular-nums">−{formatPrice(Number(order.discount_amount))}</span>
                        </div>
                    </div>
                )}
                <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-medium">
                    <span>{t('common.total')}</span><span className="tabular-nums">{formatPrice(Number(order.total))}</span>
                </div>
            </DialogContent>
            <DialogActions><Button onClick={onClose}>{t('common.close')}</Button></DialogActions>
        </Dialog>
    );
}

/** Read-only list of orders, each with a dialog showing its photos. */
function OrdersTable({ orders, loading, emptyMessage, showClient = false, showToolbar = false, onStatusChange }: OrdersTableProps) {
    const { t, i18n } = useTranslation();
    const [viewing, setViewing] = useState<Order | null>(null);
    const statuses = orderStatuses(t);

    const columns: GridColDef<Order>[] = [
        { field: 'number', headerName: t('ordersTable.order'), width: 110, sortComparator: (a: string, b: string) => Number(a.slice(4)) - Number(b.slice(4)) },
        { field: 'created_at', headerName: t('ordersTable.date'), minWidth: 170, flex: showClient ? 0 : 1, valueFormatter: (value: string) => formatDate(value) },
        ...(showClient ? clientColumns(t) : []),
        { field: 'discount_code', headerName: t('ordersTable.discountCode'), width: 140 },
        {
            field: 'status', headerName: t('ordersTable.status'), width: 150, type: 'singleSelect', valueOptions: statuses.map(({ value, label }) => ({ value, label })),
            renderCell: ({ row }) => (onStatusChange ? (
                <Select
                    variant="standard"
                    disableUnderline
                    value={row.status}
                    onChange={(event) => onStatusChange(row, event.target.value)}
                    // Keep the arrow keys for the options instead of moving through the table.
                    onKeyDown={(event) => event.stopPropagation()}
                    slotProps={{ input: { 'aria-label': t('ordersTable.statusOf', { number: row.number }) } }}
                    className="text-sm"
                >
                    {statuses.map(({ value }) => (
                        <MenuItem key={value} value={value}><StatusLabel status={value} /></MenuItem>
                    ))}
                </Select>
            ) : <StatusLabel status={row.status} />),
        },
        { field: 'photos', headerName: t('ordersTable.photos'), type: 'number', width: 80, valueGetter: (_, order) => order.items.reduce((sum, item) => sum + item.quantity, 0) },
        { field: 'total', headerName: t('common.total'), type: 'number', width: 100, valueGetter: (value: string) => Number(value), valueFormatter: (value: number) => formatPrice(value) },
        {
            field: 'actions', headerName: t('ordersTable.details'), width: 80, sortable: false, filterable: false, disableColumnMenu: true, disableExport: true,
            renderCell: ({ row }) => (
                <IconButton size="small" color="primary" aria-label={t('ordersTable.view', { number: row.number })} onClick={() => setViewing(row)}>
                    <VisibilityIcon fontSize="small" />
                </IconButton>
            ),
        },
    ];

    return (
        <>
            <Paper className="h-120 w-full overflow-hidden rounded-lg shadow-md">
                <DataGrid
                    rows={orders}
                    columns={columns}
                    loading={loading}
                    pageSizeOptions={[5, 10, 25]}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                    localeText={{ ...dataGridLocaleText(i18n.resolvedLanguage), noRowsLabel: emptyMessage }}
                    showToolbar={showToolbar}
                    // The print preview cuts the table off, so only offer the CSV.
                    slotProps={{ toolbar: { printOptions: { disableToolbarButton: true } } }}
                    disableRowSelectionOnClick
                />
            </Paper>
            {viewing && <OrderDialog order={viewing} onClose={() => setViewing(null)} />}
        </>
    );
}

export default OrdersTable;

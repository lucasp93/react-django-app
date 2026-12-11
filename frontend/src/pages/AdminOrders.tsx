import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { apiFetch, errorMessage } from '../auth/api';
import { formatPrice, formatSize } from '../cart/CartContext';
import { Order } from '../interfaces/Interfaces';

const NO_FILTERS = { number: '', first_name: '', last_name: '', email: '' };

const FILTER_FIELDS: { name: keyof typeof NO_FILTERS; label: string; placeholder?: string }[] = [
    { name: 'number', label: 'Order number', placeholder: 'ORD-1' },
    { name: 'first_name', label: 'Name' },
    { name: 'last_name', label: 'Last name' },
    { name: 'email', label: 'Email' },
];

function OrderDialog({ order, onClose }: { order: Order; onClose: () => void }) {
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="order-title">
            <DialogTitle id="order-title">{order.number}</DialogTitle>
            <DialogContent>
                <div className="mb-2 text-sm text-gray-600 wrap-anywhere">
                    <p>{order.first_name} {order.last_name}</p>
                    <p>{order.email} · {order.phone}</p>
                    <p>{new Date(order.created_at).toLocaleString()}</p>
                </div>
                <ul className="divide-y divide-gray-200">
                    {order.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 py-3">
                            <img src={item.photo_url} alt="" className="size-14 shrink-0 rounded-lg bg-gray-200 object-cover" />
                            <div className="min-w-0 grow">
                                <p className="truncate font-medium">{item.photo_name}</p>
                                <p className="text-sm text-gray-600">
                                    {formatSize(item.size)} · {item.quantity} × {formatPrice(Number(item.unit_price))}
                                </p>
                            </div>
                            <span className="tabular-nums">{formatPrice(Number(item.subtotal))}</span>
                        </li>
                    ))}
                </ul>
                <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-medium">
                    <span>Total</span><span className="tabular-nums">{formatPrice(Number(order.total))}</span>
                </div>
            </DialogContent>
            <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
        </Dialog>
    );
}

function AdminOrders() {
    const [filters, setFilters] = useState(NO_FILTERS);
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewing, setViewing] = useState<Order | null>(null);

    useEffect(() => {
        let stale = false;
        // Wait for a pause in typing before searching.
        const timer = setTimeout(async () => {
            setLoading(true);
            setError('');
            try {
                const response = await apiFetch(`/api/orders/?${new URLSearchParams(filters)}`);
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setOrders(data);
                else setError(errorMessage(data, 'Could not load the orders.'));
            } catch {
                if (!stale) setError('Could not load the orders.');
            } finally {
                if (!stale) setLoading(false);
            }
        }, 300);
        return () => {
            stale = true;
            clearTimeout(timer);
        };
    }, [filters]);

    const columns: GridColDef<Order>[] = [
        { field: 'number', headerName: 'Order', width: 110, sortComparator: (a: string, b: string) => Number(a.slice(4)) - Number(b.slice(4)) },
        { field: 'created_at', headerName: 'Date', width: 170, valueFormatter: (value: string) => new Date(value).toLocaleString() },
        { field: 'first_name', headerName: 'Name', flex: 1, minWidth: 110 },
        { field: 'last_name', headerName: 'Last name', flex: 1, minWidth: 110 },
        { field: 'email', headerName: 'Email', flex: 1.5, minWidth: 180 },
        { field: 'phone', headerName: 'Phone', width: 130 },
        { field: 'photos', headerName: 'Photos', type: 'number', width: 80, valueGetter: (_, order) => order.items.reduce((sum, item) => sum + item.quantity, 0) },
        { field: 'total', headerName: 'Total', type: 'number', width: 100, valueGetter: (value: string) => Number(value), valueFormatter: (value: number) => formatPrice(value) },
        {
            field: 'actions', headerName: 'Details', width: 80, sortable: false, filterable: false, disableColumnMenu: true,
            renderCell: ({ row }) => (
                <IconButton size="small" color="primary" aria-label={`View ${row.number}`} onClick={() => setViewing(row)}>
                    <VisibilityIcon fontSize="small" />
                </IconButton>
            ),
        },
    ];

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1">Orders</Typography>
            <Paper role="search" className="rounded-lg p-4 shadow-md sm:p-6">
                <div className="grid items-center gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)_auto]">
                    {FILTER_FIELDS.map(({ name, label, placeholder }) => (
                        <TextField
                            key={name}
                            label={label}
                            placeholder={placeholder}
                            size="small"
                            fullWidth
                            autoComplete="off"
                            value={filters[name]}
                            onChange={(e) => setFilters((current) => ({ ...current, [name]: e.target.value }))}
                        />
                    ))}
                    <Button onClick={() => setFilters(NO_FILTERS)}>Clear</Button>
                </div>
                {error && <Alert severity="error" className="mt-4">{error}</Alert>}
            </Paper>
            <Paper className="h-120 w-full overflow-hidden rounded-lg shadow-md">
                <DataGrid
                    rows={orders}
                    columns={columns}
                    loading={loading}
                    pageSizeOptions={[5, 10, 25]}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                    localeText={{ noRowsLabel: 'No orders found' }}
                    disableRowSelectionOnClick
                />
            </Paper>
            {viewing && <OrderDialog order={viewing} onClose={() => setViewing(null)} />}
        </div>
    );
}

export default AdminOrders;

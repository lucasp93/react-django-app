import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import EmailIcon from '@mui/icons-material/Email';
import { DataGrid, GridColDef, useGridApiRef } from '@mui/x-data-grid';
import { dataGridLocaleText } from '../admin/dataGridLocale';
import SendCodesDialog from '../admin/SendCodesDialog';
import { apiFetch, errorMessage } from '../auth/api';
import { DISCOUNT_STATUSES, NO_DISCOUNT_FILTERS } from '../constants/app.constant';
import { DiscountCode, DiscountStatus, SendCodesResult } from '../interfaces/Interfaces';
import { useSettings } from '../settings/settingsStore';
import { todayUtc } from '../admin/dates';

const URL = '/api/discount-codes/';
const DOWNLOAD_NAME = 'discount-codes';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

function StatusLabel({ status }: { status: DiscountStatus }) {
    const { t } = useTranslation();
    const { color } = DISCOUNT_STATUSES.find(({ value }) => value === status)!;
    return (
        <span className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
            {t(`adminDiscountsPage.${status}`)}
        </span>
    );
}

/** Admin page of the discount codes: make them at random, email them to users, filter them, change or delete them, and download the list. */
function AdminDiscounts() {
    const { t, i18n } = useTranslation();
    const { max_new_codes: maxNewCodes } = useSettings();
    const apiRef = useGridApiRef();
    const [codes, setCodes] = useState<DiscountCode[]>([]);
    const [filters, setFilters] = useState(NO_DISCOUNT_FILTERS);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');
    // Bumped to load the list again.
    const [version, setVersion] = useState(0);
    const [creating, setCreating] = useState(false);
    const [sending, setSending] = useState(false);
    const [editing, setEditing] = useState<DiscountCode | null>(null);
    const [deleting, setDeleting] = useState<DiscountCode | null>(null);

    useEffect(() => {
        let stale = false;
        // Wait for a pause in typing before searching. Empty filters are not sent.
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value.trim()));
                const response = await apiFetch(`${URL}?${query}`);
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) {
                    setCodes(data);
                    setLoadError('');
                } else {
                    setLoadError(errorMessage(data, i18n.t('adminDiscountsPage.loadError')));
                }
            } catch {
                if (!stale) setLoadError(i18n.t('adminDiscountsPage.loadError'));
            } finally {
                if (!stale) setLoading(false);
            }
        }, 300);
        return () => {
            stale = true;
            clearTimeout(timer);
        };
    }, [filters, version, i18n]);

    const reload = useCallback(() => setVersion((current) => current + 1), []);

    const create = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setError('');
        setNotice('');
        setCreating(true);
        try {
            const response = await apiFetch(URL, {
                method: 'POST',
                headers: JSON_HEADERS,
                body: JSON.stringify({
                    percentage: Number(data.get('percentage')),
                    max_uses: Number(data.get('max_uses')),
                    quantity: Number(data.get('quantity')),
                    // Without a date, the codes never expire.
                    expires_on: data.get('expires_on') || null,
                }),
            });
            const body = await response.json().catch(() => null);
            if (response.ok) {
                setNotice(t('adminDiscountsPage.created', { count: body.length }));
                form.reset();
                reload();
            } else {
                setError(errorMessage(body, t('adminDiscountsPage.createError')));
            }
        } catch {
            setError(t('common.serverError'));
        } finally {
            setCreating(false);
        }
    };

    const sent = ({ sent: count, failed }: SendCodesResult) => {
        setSending(false);
        setNotice(t('adminDiscountsPage.sent', { count }));
        setError(failed.length ? t('adminDiscountsPage.notSent', { users: failed.join(', ') }) : '');
        reload();
    };

    const columns: GridColDef<DiscountCode>[] = [
        { field: 'code', headerName: t('adminDiscountsPage.code'), minWidth: 130, flex: 1 },
        {
            field: 'status', headerName: t('adminDiscountsPage.status'), width: 120, type: 'singleSelect',
            valueOptions: DISCOUNT_STATUSES.map(({ value }) => ({ value, label: t(`adminDiscountsPage.${value}`) })),
            renderCell: ({ row }) => <StatusLabel status={row.status} />,
        },
        {
            // A guest has an order but no account. A code that was never used has neither.
            field: 'username', headerName: t('adminDiscountsPage.username'), minWidth: 130, flex: 1,
            valueGetter: (_, row) => row.username ?? (row.order ? t('adminDiscountsPage.guest') : ''),
            // The email shows on hover.
            renderCell: ({ row, value }) => row.email ? <Tooltip title={row.email}><span>{value}</span></Tooltip> : value,
        },
        { field: 'percentage', headerName: t('adminDiscountsPage.percentage'), type: 'number', width: 110, valueFormatter: (value: number) => `${value}%` },
        { field: 'order', headerName: t('adminDiscountsPage.order'), width: 110, valueGetter: (value: string | null) => value ?? '' },
        { field: 'uses_left', headerName: t('adminDiscountsPage.usesLeft'), type: 'number', width: 120 },
        { field: 'max_uses', headerName: t('adminDiscountsPage.totalUses'), type: 'number', width: 120 },
        {
            field: 'expires_on', headerName: t('adminDiscountsPage.validUntil'), width: 140,
            // The time keeps the date from moving a day back west of Greenwich.
            valueFormatter: (value: string | null) => value
                ? new Date(`${value}T00:00:00`).toLocaleDateString(i18n.resolvedLanguage)
                : t('adminDiscountsPage.noExpiration'),
        },
        {
            // Not in the downloaded file.
            field: 'actions', headerName: t('adminDiscountsPage.actions'), width: 110, sortable: false, filterable: false, disableColumnMenu: true, disableExport: true,
            renderCell: ({ row }) => (
                <>
                    <IconButton size="small" color="primary" aria-label={t('adminDiscountsPage.edit', { code: row.code })} onClick={() => setEditing(row)}>
                        <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" aria-label={t('adminDiscountsPage.delete', { code: row.code })} onClick={() => setDeleting(row)}>
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </>
            ),
        },
    ];

    const setFilter = (name: keyof typeof NO_DISCOUNT_FILTERS, value: string) => setFilters((current) => ({ ...current, [name]: value }));

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">{t('adminDiscountsPage.title')}</Typography>

            <Paper className="rounded-lg p-4 shadow-md sm:p-6">
                <form onSubmit={create} aria-label={t('adminDiscountsPage.createTitle')} className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)_auto]">
                    <TextField name="percentage" label={t('adminDiscountsPage.percentage')} type="number" size="small" required defaultValue={10} slotProps={{ htmlInput: { min: 1, max: 100 } }} />
                    <TextField name="max_uses" label={t('adminDiscountsPage.uses')} helperText={t('adminDiscountsPage.usesHelp')} type="number" size="small" required defaultValue={1} slotProps={{ htmlInput: { min: 1, max: 100000 } }} />
                    <TextField name="quantity" label={t('adminDiscountsPage.quantity')} type="number" size="small" required defaultValue={1} slotProps={{ htmlInput: { min: 1, max: maxNewCodes } }} />
                    <TextField name="expires_on" label={t('adminDiscountsPage.expiresOn')} helperText={t('adminDiscountsPage.expiresHelp')} type="date" size="small" slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: todayUtc() } }} />
                    <Button type="submit" variant="contained" disabled={creating}>
                        {creating ? t('adminDiscountsPage.generating') : t('adminDiscountsPage.generate')}
                    </Button>
                </form>
                {notice && <Alert severity="success" className="mt-4">{notice}</Alert>}
                {error && <Alert severity="error" className="mt-4">{error}</Alert>}
                {loadError && <Alert severity="error" className="mt-4">{loadError}</Alert>}
            </Paper>

            <Paper role="search" className="rounded-lg p-4 shadow-md sm:p-6">
                <div className="grid items-center gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(5,1fr)_auto]">
                    <TextField label={t('adminDiscountsPage.code')} size="small" autoComplete="off" value={filters.code} onChange={(e) => setFilter('code', e.target.value)} />
                    <TextField select label={t('adminDiscountsPage.status')} size="small" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
                        <MenuItem value="">{t('adminDiscountsPage.statusAll')}</MenuItem>
                        {DISCOUNT_STATUSES.map(({ value }) => <MenuItem key={value} value={value}>{t(`adminDiscountsPage.${value}`)}</MenuItem>)}
                    </TextField>
                    <TextField label={t('adminDiscountsPage.username')} size="small" autoComplete="off" value={filters.username} onChange={(e) => setFilter('username', e.target.value)} />
                    <TextField label={t('adminDiscountsPage.percentage')} size="small" type="number" value={filters.percentage} onChange={(e) => setFilter('percentage', e.target.value)} />
                    <TextField label={t('adminDiscountsPage.order')} size="small" autoComplete="off" placeholder="ORD-1" value={filters.order} onChange={(e) => setFilter('order', e.target.value)} />
                    <Button onClick={() => setFilters(NO_DISCOUNT_FILTERS)}>{t('adminDiscountsPage.clear')}</Button>
                </div>
            </Paper>

            <div className="flex flex-wrap justify-end gap-2">
                <Button variant="contained" startIcon={<EmailIcon />} onClick={() => { setNotice(''); setError(''); setSending(true); }}>
                    {t('adminDiscountsPage.sendCodes')}
                </Button>
                {/* Downloads the rows as they are filtered, without the actions column (disableExport). */}
                <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => apiRef.current?.exportDataAsCsv({ fileName: DOWNLOAD_NAME })}>
                    {t('adminDiscountsPage.download')}
                </Button>
            </div>
            <Paper className="h-120 w-full overflow-hidden rounded-lg shadow-md">
                <DataGrid
                    apiRef={apiRef}
                    rows={codes}
                    columns={columns}
                    loading={loading}
                    pageSizeOptions={[5, 10, 25, 50]}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                    localeText={{ ...dataGridLocaleText(i18n.resolvedLanguage), noRowsLabel: t('adminDiscountsPage.empty') }}
                    showToolbar
                    // The search area above is the only way to filter.
                    disableColumnFilter
                    // Downloading has its own button above the table.
                    slotProps={{ toolbar: { showQuickFilter: false, printOptions: { disableToolbarButton: true }, csvOptions: { disableToolbarButton: true } } }}
                    disableRowSelectionOnClick
                />
            </Paper>

            {sending && <SendCodesDialog onClose={() => setSending(false)} onSent={sent} />}
            {editing && <EditDialog code={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
            {deleting && <DeleteDialog code={deleting} onClose={() => setDeleting(null)} onDeleted={() => { setDeleting(null); reload(); }} />}
        </div>
    );
}

function EditDialog({ code, onClose, onSaved }: { code: DiscountCode; onClose: () => void; onSaved: () => void }) {
    const { t } = useTranslation();
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setError('');
        setSaving(true);
        try {
            const response = await apiFetch(`${URL}${code.id}/`, {
                method: 'PATCH',
                headers: JSON_HEADERS,
                body: JSON.stringify({
                    percentage: Number(data.get('percentage')),
                    max_uses: Number(data.get('max_uses')),
                    uses_left: Number(data.get('uses_left')),
                }),
            });
            if (response.ok) return onSaved();
            setError(errorMessage(await response.json().catch(() => null), t('adminDiscountsPage.updateError')));
        } catch {
            setError(t('common.serverError'));
        }
        setSaving(false);
    };

    return (
        <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="edit-code-title">
            <form onSubmit={save}>
                <DialogTitle id="edit-code-title">{t('adminDiscountsPage.editTitle', { code: code.code })}</DialogTitle>
                <DialogContent>
                    <DialogContentText className="mb-4">{t('adminDiscountsPage.editHelp')}</DialogContentText>
                    <div className="grid gap-4">
                        <TextField name="percentage" label={t('adminDiscountsPage.percentage')} type="number" required defaultValue={code.percentage} slotProps={{ htmlInput: { min: 1, max: 100 } }} />
                        <TextField name="max_uses" label={t('adminDiscountsPage.totalUses')} type="number" required defaultValue={code.max_uses} slotProps={{ htmlInput: { min: 1, max: 100000 } }} />
                        <TextField name="uses_left" label={t('adminDiscountsPage.usesLeft')} type="number" required defaultValue={code.uses_left} slotProps={{ htmlInput: { min: 0, max: 100000 } }} />
                    </div>
                    {error && <Alert severity="error" className="mt-4">{error}</Alert>}
                </DialogContent>
                <DialogActions className="px-6 pb-4">
                    <Button onClick={onClose} disabled={saving}>{t('common.cancel')}</Button>
                    <Button type="submit" variant="contained" disabled={saving}>{saving ? t('common.saving') : t('common.save')}</Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}

function DeleteDialog({ code, onClose, onDeleted }: { code: DiscountCode; onClose: () => void; onDeleted: () => void }) {
    const { t } = useTranslation();
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);

    const remove = async () => {
        setError('');
        setDeleting(true);
        try {
            const response = await apiFetch(`${URL}${code.id}/`, { method: 'DELETE' });
            if (response.ok) return onDeleted();
            setError(errorMessage(await response.json().catch(() => null), t('adminDiscountsPage.deleteError')));
        } catch {
            setError(t('common.serverError'));
        }
        setDeleting(false);
    };

    return (
        <Dialog open onClose={deleting ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="delete-code-title">
            <DialogTitle id="delete-code-title">{t('adminDiscountsPage.deleteTitle', { code: code.code })}</DialogTitle>
            <DialogContent>
                <DialogContentText>{t('adminDiscountsPage.deleteText')}</DialogContentText>
                {error && <Alert severity="error" className="mt-4">{error}</Alert>}
            </DialogContent>
            <DialogActions className="px-6 pb-4">
                <Button onClick={onClose} disabled={deleting}>{t('common.cancel')}</Button>
                <Button color="error" variant="contained" onClick={remove} disabled={deleting}>{t('common.delete')}</Button>
            </DialogActions>
        </Dialog>
    );
}

export default AdminDiscounts;

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import AnnouncementForm from '../admin/AnnouncementForm';
import { dataGridLocaleText } from '../admin/dataGridLocale';
import { apiFetch, errorMessage } from '../auth/api';
import { ANNOUNCEMENT_TYPES, ANNOUNCEMENT_URL, NO_ANNOUNCEMENT_FILTERS } from '../constants/app.constant';
import { Announcement, AnnouncementType } from '../interfaces/Interfaces';

/** Admin page of the announcements of the bar in the home page: create, change and delete them. */
function AdminAnnouncements() {
    const { t, i18n } = useTranslation();
    const [items, setItems] = useState<Announcement[]>([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState<Announcement | null>(null);
    const [deleting, setDeleting] = useState<Announcement | null>(null);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [filters, setFilters] = useState(NO_ANNOUNCEMENT_FILTERS);
    // Bumped to load the list again, and to empty the form.
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let stale = false;
        (async () => {
            try {
                const response = await apiFetch(ANNOUNCEMENT_URL);
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setItems(data);
                else setError(errorMessage(data, i18n.t('adminAnnouncementsPage.loadError')));
            } catch {
                if (!stale) setError(i18n.t('adminAnnouncementsPage.loadError'));
            } finally {
                if (!stale) setLoading(false);
            }
        })();
        return () => {
            stale = true;
        };
    }, [version, i18n]);

    const reload = () => {
        setEditing(null);
        setError('');
        setVersion((current) => current + 1);
    };

    const remove = async (item: Announcement) => {
        setDeleting(null);
        setNotice('');
        setError('');
        try {
            const response = await apiFetch(`${ANNOUNCEMENT_URL}${item.id}/`, { method: 'DELETE' });
            if (response.ok) reload();
            else setError(errorMessage(await response.json().catch(() => null), t('adminAnnouncementsPage.deleteError')));
        } catch {
            setError(t('common.serverError'));
        }
    };

    // Only the row changes: loading the list again would empty the form.
    const setEnabled = async (item: Announcement, enabled: boolean) => {
        setNotice('');
        setError('');
        const show = (value: boolean) => setItems((current) => current.map((one) => (one.id === item.id ? { ...one, enabled: value } : one)));
        show(enabled);
        try {
            const response = await apiFetch(`${ANNOUNCEMENT_URL}${item.id}/`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled }),
            });
            if (response.ok) return;
            setError(errorMessage(await response.json().catch(() => null), t('adminAnnouncementsPage.saveError')));
        } catch {
            setError(t('common.serverError'));
        }
        show(!enabled);
    };

    // All of them are loaded, so they are filtered here.
    const rows = items.filter(({ type, enabled }) =>
        (!filters.type || type === filters.type) && (!filters.status || enabled === (filters.status === 'enabled')));
    const setFilter = (name: keyof typeof NO_ANNOUNCEMENT_FILTERS, value: string) => setFilters((current) => ({ ...current, [name]: value }));

    const columns: GridColDef<Announcement>[] = [
        {
            field: 'enabled', headerName: t('adminAnnouncementsPage.enabled'), type: 'boolean', width: 110,
            renderCell: ({ row }) => (
                <Switch size="small" checked={row.enabled} onChange={(e) => setEnabled(row, e.target.checked)} slotProps={{ input: { 'aria-label': t('adminAnnouncementsPage.enable', { text: row.text }) } }} />
            ),
        },
        { field: 'type', headerName: t('adminAnnouncementsPage.type'), width: 140, valueFormatter: (value: AnnouncementType) => t(`adminAnnouncementsPage.types.${value}`) },
        { field: 'text', headerName: t('adminAnnouncementsPage.text'), minWidth: 200, flex: 1 },
        { field: 'translation', headerName: t('adminAnnouncementsPage.translation'), minWidth: 200, flex: 1 },
        {
            field: 'actions', headerName: t('adminAnnouncementsPage.actions'), width: 110, sortable: false, filterable: false, disableColumnMenu: true,
            renderCell: ({ row }) => (
                <>
                    <IconButton size="small" color="primary" aria-label={t('adminAnnouncementsPage.edit', { text: row.text })} onClick={() => { setNotice(''); setEditing(row); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                        <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" aria-label={t('adminAnnouncementsPage.delete', { text: row.text })} onClick={() => setDeleting(row)}>
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </>
            ),
        },
    ];

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">{t('adminAnnouncementsPage.title')}</Typography>
            <AnnouncementForm
                key={`${editing?.id ?? 'new'}-${version}`}
                item={editing}
                onSaved={() => { reload(); setNotice(t('adminAnnouncementsPage.saved')); }}
                onCancel={() => setEditing(null)}
            />
            {notice && <Alert severity="success">{notice}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}
            <Paper role="search" className="rounded-lg p-4 shadow-md sm:p-6">
                <div className="grid items-center gap-4 sm:grid-cols-[repeat(2,minmax(0,15rem))_auto] sm:justify-start">
                    <TextField select label={t('adminAnnouncementsPage.type')} size="small" value={filters.type} onChange={(e) => setFilter('type', e.target.value)}>
                        <MenuItem value="">{t('adminAnnouncementsPage.all')}</MenuItem>
                        {ANNOUNCEMENT_TYPES.map((value) => <MenuItem key={value} value={value}>{t(`adminAnnouncementsPage.types.${value}`)}</MenuItem>)}
                    </TextField>
                    <TextField select label={t('adminAnnouncementsPage.status')} size="small" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
                        <MenuItem value="">{t('adminAnnouncementsPage.all')}</MenuItem>
                        <MenuItem value="enabled">{t('adminAnnouncementsPage.enabled')}</MenuItem>
                        <MenuItem value="disabled">{t('adminAnnouncementsPage.disabled')}</MenuItem>
                    </TextField>
                    <Button onClick={() => setFilters(NO_ANNOUNCEMENT_FILTERS)}>{t('adminAnnouncementsPage.clear')}</Button>
                </div>
            </Paper>
            <Paper className="h-120 w-full overflow-hidden rounded-lg shadow-md">
                <DataGrid
                    rows={rows}
                    // The search area above is the only way to filter.
                    disableColumnFilter
                    columns={columns}
                    loading={loading}
                    pageSizeOptions={[5, 10, 25]}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                    localeText={{ ...dataGridLocaleText(i18n.resolvedLanguage), noRowsLabel: t('adminAnnouncementsPage.empty') }}
                    disableRowSelectionOnClick
                />
            </Paper>
            {deleting && (
                <Dialog open onClose={() => setDeleting(null)} aria-labelledby="delete-announcement-title">
                    <DialogTitle id="delete-announcement-title">{t('adminAnnouncementsPage.deleteTitle')}</DialogTitle>
                    <DialogActions className="px-6 pb-4">
                        <Button onClick={() => setDeleting(null)}>{t('common.cancel')}</Button>
                        <Button color="error" variant="contained" onClick={() => remove(deleting)}>{t('common.delete')}</Button>
                    </DialogActions>
                </Dialog>
            )}
        </div>
    );
}

export default AdminAnnouncements;

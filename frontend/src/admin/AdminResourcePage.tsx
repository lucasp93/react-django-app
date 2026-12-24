import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { apiFetch, errorMessage } from '../auth/api';
import ResourceForm from './ResourceForm';
import { dataGridLocaleText } from './dataGridLocale';
import { AdminResourcePageProps, ResourceItem, ResourceToggle } from '../interfaces/Interfaces';

/** Admin page for one model: a create/update form above the list of records. */
function AdminResourcePage({ title, noun, nounGender = '', endpoint, fields, columns, deleteWarning, loadError, formGridClassName, toggles = [] }: AdminResourcePageProps) {
    const { t, i18n } = useTranslation();
    const nounOptions = { noun, title: title.toLowerCase(), context: nounGender };
    const [items, setItems] = useState<ResourceItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState<ResourceItem | null>(null);
    const [error, setError] = useState('');
    const [toggling, setToggling] = useState(false);
    // Bumped to refetch the list, and to give the form a clean slate.
    const [listVersion, setListVersion] = useState(0);
    const [formVersion, setFormVersion] = useState(0);

    useEffect(() => {
        let stale = false;
        const listError = i18n.t('adminResourcePage.loadError', { noun, title: title.toLowerCase() });
        apiFetch(endpoint)
            .then(async (response) => {
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setItems(data);
                else setError(errorMessage(data, listError));
            })
            .catch(() => {
                if (!stale) setError(listError);
            })
            .finally(() => {
                if (!stale) setLoading(false);
            });
        return () => {
            stale = true;
        };
    }, [endpoint, noun, title, listVersion, i18n]);

    const resetForm = () => {
        setEditing(null);
        setError('');
        setListVersion((current) => current + 1);
        setFormVersion((current) => current + 1);
    };

    const startEditing = (item: ResourceItem) => {
        setError('');
        setEditing(item);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (item: ResourceItem) => {
        const question = `${t('adminResourcePage.deleteConfirm', nounOptions)}${deleteWarning ? ` ${deleteWarning}` : ''}`;
        if (!window.confirm(question)) return;

        setError('');
        try {
            const response = await apiFetch(`${endpoint}${item.id}/`, { method: 'DELETE' });
            if (!response.ok) {
                setError(errorMessage(await response.json().catch(() => null), t('adminResourcePage.deleteError', nounOptions)));
                return;
            }
            // Only empty the form if it holds the deleted record, which may have changed while waiting.
            setEditing((current) => (current?.id === item.id ? null : current));
            setListVersion((current) => current + 1);
        } catch {
            setError(t('common.serverError'));
        }
    };

    const handleToggle = async (item: ResourceItem, field: string, value: boolean) => {
        setError('');
        setToggling(true);
        setItems((current) => current.map((one) => (one.id === item.id ? { ...one, [field]: value } : one)));
        try {
            const response = await apiFetch(`${endpoint}${item.id}/`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [field]: value }),
            });
            if (!response.ok) {
                setError(errorMessage(await response.json().catch(() => null), t('adminResourcePage.updateError', nounOptions)));
            }
        } catch {
            setError(t('common.serverError'));
        } finally {
            // Shows what was saved, including other records that changed with it. The form is left as it is.
            setListVersion((current) => current + 1);
            setToggling(false);
        }
    };

    const withSwitch = (column: GridColDef, toggle?: ResourceToggle): GridColDef => (toggle ? {
        ...column,
        renderCell: ({ row, tabIndex }) => (
            <Switch
                size="small"
                checked={Boolean(row[column.field])}
                // While a record is in the form, saving it would undo a change made here.
                disabled={toggling || Boolean(editing) || (toggle.lockedWhenOn && Boolean(row[column.field]))}
                onChange={(e) => handleToggle(row, column.field, e.target.checked)}
                slotProps={{ input: { 'aria-label': `${column.headerName}: ${row.name}`, tabIndex } }}
            />
        ),
    } : column);

    const actionsColumn: GridColDef<ResourceItem> = {
        field: 'actions',
        headerName: t('adminResourcePage.actions'),
        width: 110,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        disableExport: true,
        renderCell: ({ row }) => (
            <>
                <Tooltip title={t('adminResourcePage.edit', nounOptions)}>
                    <IconButton color="primary" size="small" aria-label={t('adminResourcePage.editRow', { ...nounOptions, id: row.id })} onClick={() => startEditing(row)}>
                        <EditIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Tooltip title={t('adminResourcePage.deleteTooltip', nounOptions)}>
                    <IconButton color="error" size="small" aria-label={t('adminResourcePage.deleteRow', { ...nounOptions, id: row.id })} onClick={() => handleDelete(row)}>
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            </>
        ),
    };

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">{title}</Typography>
            <ResourceForm
                key={`${editing?.id ?? 'new'}-${formVersion}`}
                title={editing
                    ? t('adminResourcePage.editTitle', { ...nounOptions, id: editing.id })
                    : t('adminResourcePage.new', nounOptions)}
                endpoint={endpoint}
                fields={fields}
                item={editing}
                error={error || loadError || ''}
                onError={setError}
                onSaved={resetForm}
                onCancel={editing ? resetForm : undefined}
                onDelete={editing ? () => handleDelete(editing) : undefined}
                gridClassName={formGridClassName}
            />
            <Paper className="h-120 w-full overflow-hidden rounded-lg shadow-md">
                <DataGrid
                    rows={items}
                    columns={[...columns.map((column) => withSwitch(column, toggles.find(({ field }) => field === column.field))), actionsColumn]}
                    loading={loading}
                    pageSizeOptions={[5, 10, 25]}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
                    localeText={dataGridLocaleText(i18n.resolvedLanguage)}
                    showToolbar
                    // The print preview cuts the table off, so only offer the CSV.
                    slotProps={{ toolbar: { printOptions: { disableToolbarButton: true } } }}
                    disableRowSelectionOnClick
                />
            </Paper>
        </div>
    );
}

export default AdminResourcePage;

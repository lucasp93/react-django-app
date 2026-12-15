import { useEffect, useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { apiFetch, errorMessage } from '../auth/api';
import ResourceForm from './ResourceForm';
import { FieldConfig, ResourceItem } from './types';

interface AdminResourcePageProps {
    /** Plural heading, such as "Albums". */
    title: string;
    /** Singular name used in the form and in messages, such as "album". */
    noun: string;
    endpoint: string;
    fields: FieldConfig[];
    columns: GridColDef[];
    /** Extra text for the delete confirmation. */
    deleteWarning?: string;
    /** An error from loading data the page depends on. */
    loadError?: string;
}

/** Admin page for one model: a create/update form above the list of records. */
function AdminResourcePage({ title, noun, endpoint, fields, columns, deleteWarning, loadError }: AdminResourcePageProps) {
    const [items, setItems] = useState<ResourceItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState<ResourceItem | null>(null);
    const [error, setError] = useState('');
    // Bumped to refetch the list, and to give the form a clean slate.
    const [listVersion, setListVersion] = useState(0);
    const [formVersion, setFormVersion] = useState(0);

    useEffect(() => {
        let stale = false;
        apiFetch(endpoint)
            .then(async (response) => {
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setItems(data);
                else setError(errorMessage(data, `Could not load the ${noun} list.`));
            })
            .catch(() => {
                if (!stale) setError(`Could not load the ${noun} list.`);
            })
            .finally(() => {
                if (!stale) setLoading(false);
            });
        return () => {
            stale = true;
        };
    }, [endpoint, noun, listVersion]);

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
        const question = `Are you sure you want to delete this ${noun}?${deleteWarning ? ` ${deleteWarning}` : ''}`;
        if (!window.confirm(question)) return;

        setError('');
        try {
            const response = await apiFetch(`${endpoint}${item.id}/`, { method: 'DELETE' });
            if (!response.ok) {
                setError(errorMessage(await response.json().catch(() => null), `Could not delete this ${noun}.`));
                return;
            }
            // Only empty the form if it holds the deleted record, which may have changed while waiting.
            setEditing((current) => (current?.id === item.id ? null : current));
            setListVersion((current) => current + 1);
        } catch {
            setError('Could not reach the server. Please try again.');
        }
    };

    const actionsColumn: GridColDef<ResourceItem> = {
        field: 'actions',
        headerName: 'Actions',
        width: 110,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        disableExport: true,
        renderCell: ({ row }) => (
            <>
                <Tooltip title={`Edit ${noun}`}>
                    <IconButton color="primary" size="small" aria-label={`Edit ${noun} ${row.id}`} onClick={() => startEditing(row)}>
                        <EditIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
                <Tooltip title={`Delete ${noun}`}>
                    <IconButton color="error" size="small" aria-label={`Delete ${noun} ${row.id}`} onClick={() => handleDelete(row)}>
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
                title={editing ? `Edit ${noun} #${editing.id}` : `New ${noun}`}
                endpoint={endpoint}
                fields={fields}
                item={editing}
                error={error || loadError || ''}
                onError={setError}
                onSaved={resetForm}
                onCancel={editing ? resetForm : undefined}
                onDelete={editing ? () => handleDelete(editing) : undefined}
            />
            <Paper className="h-120 w-full overflow-hidden rounded-lg shadow-md">
                <DataGrid
                    rows={items}
                    columns={[...columns, actionsColumn]}
                    loading={loading}
                    pageSizeOptions={[5, 10, 25]}
                    initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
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

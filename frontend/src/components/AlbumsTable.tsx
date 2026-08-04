import React, { useState } from 'react';
import {
    ColumnsPanelTrigger,
    DataGrid,
    GridColDef,
    FilterPanelTrigger,
    useGridApiContext,
    Toolbar,
    ToolbarButton
} from '@mui/x-data-grid';
import Popper from '@mui/material/Popper';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Paper from '@mui/material/Paper';
import IconButton from '@mui/material/IconButton';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useNavigate } from 'react-router-dom';
import { Typography } from '@mui/material';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import TextField from '@mui/material/TextField';
import ViewColumnIcon from '@mui/icons-material/ViewColumn';
import Button from '@mui/material/Button';
import FilterListIcon from '@mui/icons-material/FilterList';
import Badge from '@mui/material/Badge';
import Stack from '@mui/material/Stack';
import InputLabel from '@mui/material/InputLabel';
import Select, { SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import PhotoAlbumIcon from '@mui/icons-material/PhotoAlbum';

interface Album {
    id?: number | string;
    name: string;
    event: string;
    author: string;
}

interface AlbumsTableProps {
    albums: Album[];
    onAlbumDeleted?: () => void;
    onAlbumAdded?: () => void;
}

function CustomAlbumToolBar({ onAlbumAdded }: { onAlbumAdded?: () => void }) {
    const [newPanelOpen, setNewPanelOpen] = React.useState(false);
    const newPanelTriggerRef = React.useRef<HTMLButtonElement>(null);
    const [event, setEvent] = useState<string>("wedding");

    const handleClose = () => {
        setNewPanelOpen(false);
    };

    const handleEventChange = (event: SelectChangeEvent) => {
        setEvent(event.target.value as string);
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        const formData = new FormData(event.target as HTMLFormElement);
        const newAlbumPayload = {
            name: formData.get('name'),
            event: formData.get('event'),
            author: formData.get('author'),
        }

        try {
            const response = await fetch('/api/albums/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(newAlbumPayload),
            });

            if (!response.ok) {
                throw new Error('HTTP error! status: ' + response.status);
            }
            if (onAlbumAdded) onAlbumAdded(); // Trigger re-fetch of albums
            handleClose();
        }catch(error) {
            console.error("Failer to add album: ", error);
        }
        handleClose();
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            handleClose();
        }
    };

    return (
        <Toolbar>
            <PhotoAlbumIcon sx={{ fontWeight: 'medium', ml: 1  }} />
            <Typography sx={{ fontWeight: 'medium', flex: 1, ml: 1 }}>
                Albums
            </Typography>
            <Tooltip title="Add new album">
                <ToolbarButton
                    ref={newPanelTriggerRef}
                    aria-describedby="new-panel"
                    onClick={() => setNewPanelOpen((prev) => !prev)}
                >
                    <AddIcon fontSize="small" />
                </ToolbarButton>
            </Tooltip>
            <Popper
                open={newPanelOpen}
                anchorEl={newPanelTriggerRef.current}
                placement="bottom-end"
                id="new-panel"
                onKeyDown={handleKeyDown}
            >
                <ClickAwayListener onClickAway={handleClose}>
                    <Paper
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2,
                            width: 300,
                            p: 2,
                        }}
                        elevation={8}
                    >
                        <Typography sx={{ fontWeight: 'bold' }}>Add new album</Typography>
                        <form onSubmit={handleSubmit}>
                            <Stack spacing={2}>
                                <TextField
                                    label="Name"
                                    name="name"
                                    size="small"
                                    autoFocus
                                    fullWidth
                                    required
                                />
                                <TextField
                                    label="Author"
                                    type="string"
                                    name="author"
                                    size="small"
                                    fullWidth
                                    required
                                />
                                <InputLabel id="album-event-label" size="small">Event</InputLabel>
                                <Select
                                    labelId="album-event-label"
                                    id="album-event"
                                    name="event" // Add name attribute for FormData to pick it up
                                    label="Event"
                                    value={event}
                                    onChange={handleEventChange}
                                    required
                                    sx={{ width: 120 }}>
                                    <MenuItem value={"birthday"}>Birthday</MenuItem>
                                    <MenuItem value={"family"}>Family</MenuItem>
                                    <MenuItem value={"wedding"}>Wedding</MenuItem>
                                </Select>
                                <Button type="submit" variant="contained" fullWidth>
                                    Add Album
                                </Button>
                            </Stack>
                        </form>
                    </Paper>
                </ClickAwayListener>
            </Popper>
            <Tooltip title="Columns">
                <ColumnsPanelTrigger render={<ToolbarButton />}>
                    <ViewColumnIcon fontSize="small" />
                </ColumnsPanelTrigger>
            </Tooltip>
            <Tooltip title="Filters">
                <FilterPanelTrigger
                    render={(props, state) => (
                        <ToolbarButton {...props} color="default">
                            <Badge badgeContent={state.filterCount} color="primary" variant="dot">
                                <FilterListIcon fontSize="small" />
                            </Badge>
                        </ToolbarButton>
                    )}
                />
            </Tooltip>
        </Toolbar>
    );
}

function AlbumsTable({ albums, onAlbumDeleted, onAlbumAdded }: AlbumsTableProps) {
    const navigate = useNavigate();

    const handleDelete = async (id: string | number) => {
        if (window.confirm("Are you sure you want to delete this album?")) {
            await fetch(`/api/albums/${id}/`, {
                method: 'DELETE',
            });
            if (onAlbumDeleted) onAlbumDeleted();
        }
    };

    const columns: GridColDef[] = [
        { field: 'id', headerName: 'ID', flex: 0.3, minWidth: 70, align: 'center', headerAlign: 'center' },
        { field: 'name', headerName: 'Name', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        { field: 'event', headerName: 'Event', flex: 1, minWidth: 200, align: 'center', headerAlign: 'center' },
        { field: 'author', headerName: 'Author', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        {
            field: 'actions',
            headerName: 'Actions',
            flex: 0.5,
            minWidth: 120,
            renderCell: (params) => (
                <>
                    <IconButton color="primary" onClick={() => navigate(`/albums/edit/${params.id}`)}>
                        <EditIcon />
                    </IconButton>
                    <IconButton color="error" onClick={() => handleDelete(params.id)}>
                        <DeleteIcon />
                    </IconButton>
                </>
            ),
        },
    ];

    // DataGrid requires each row to have a unique 'id'.
    const rows = (Array.isArray(albums) ? albums : []).map((album: Album, index: number) => ({        id: album.id || `temp-${index}`,
        name: album.name,
        event: album.event,
        author: album.author,
    }));

    return (
        <Paper sx={{ height: 400, width: '100%', marginTop: "1rem" }}>
            <DataGrid
                rows={rows}
                columns={columns}
                pageSizeOptions={[5, 10, 25]}
                initialState={{
                    pagination: {
                        paginationModel: {
                            pageSize: 5,
                        },
                    },
                }}
                slots={{ toolbar: () => <CustomAlbumToolBar onAlbumAdded={onAlbumAdded} /> }}
                showToolbar
                disableRowSelectionOnClick
            />
        </Paper>
    );
}

export default AlbumsTable;
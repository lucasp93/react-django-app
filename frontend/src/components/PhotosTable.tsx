import React, { useState, useEffect, ChangeEvent, useCallback } from 'react';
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
import Checkbox from "@mui/material/Checkbox";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import { Photo, Album } from '../interfaces/Interfaces';

interface PhotosTableProps {
    photos: Photo[];
    onPhotoDeleted?: () => void;
    onPhotoAdded?: () => void;
}

function CustomPhotosToolBar({ onPhotoAdded }: { onPhotoAdded?: () => void }) {
    const [newPanelOpen, setNewPanelOpen] = React.useState(false);
    const newPanelTriggerRef = React.useRef<HTMLButtonElement>(null);
    const [name, setName] = useState("");
    const [author, setAuthor] = useState("");
    const [featured, setFeatured] = useState<boolean>(false);
    const [album, setAlbum] = useState<string | number>("");
    const [photoUrl, setPhotoUrl] = useState<string>("");
    const [type, setType] = useState<string>("wedding");
    const [albums, setAlbums] = useState<Album[]>([]);

    const fetchAlbumsByType = useCallback(async (albumType: string) => {
        const url = albumType === '' ? "/api/albums/" : `/api/albums/?event=${albumType}`
        try {
            const res = await fetch(url);
            const data = await res.json()
            setAlbums(data);
            // check if album exists for type, if so set the first one as default
            if (data.length > 0) {
                setAlbum(data[0].id || "");
            }
        } catch (error) {
            console.error("Error fetching albums: ", error);
        }
    }, [])

    const handleClose = () => {
        setNewPanelOpen(false);
    };

    const handleFeaturedChange = (event: ChangeEvent<HTMLInputElement>) => {
        setFeatured(event.target.checked);
    }

    // Handle album type dropdown selection
    const handleTypeChange = async (event: SelectChangeEvent) => {
        setType(event.target.value as string);
        fetchAlbumsByType(event.target.value as string)

        // Get albums based on type selection
        const url = event.target.value === '' ? "/api/albums/" : `/api/albums/?event=${event.target.value}`;

        await fetch(url, {
            method: "GET",
            headers: { "Content-Type": "application/json" }
        })
            .then((res) => res.json())
            .then((data) => {
                setAlbums(data);
            })
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        const formData = new FormData(event.target as HTMLFormElement);
        const newPhotoPayload = {
            // Assuming the backend expects 'name' for the name field,
            // based on the PhotoForm.tsx implementation where formData.get('name') is mapped to 'name'.
            name: formData.get('name'), // Backend views.py expects 'name'
            featured: featured,
            album: formData.get('album'),
            author: formData.get('author'),
            url: formData.get('url'),
        };

        try {
            const response = await fetch('/api/photos/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(newPhotoPayload),
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            if (onPhotoAdded) onPhotoAdded(); // Trigger re-fetch of photos
            handleClose();
        } catch (error) {
            console.error("Failed to add photo:", error);
        }
    };

    // Handle change in album dropdown
    const handleAlbumChange = (event: SelectChangeEvent<string | number>) => {
        const albumId = event.target.value as string;
        setAlbum(albumId);
    }

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            handleClose();
        }
    };

    // Initial fetch for albums based on the default 'type'
    useEffect(() => {
        fetchAlbumsByType(type);
    }, [fetchAlbumsByType, type]);

    return (
        <Toolbar>
            <Typography sx={{ fontWeight: 'medium', flex: 1, ml: 2 }}>
                📷 Photos
            </Typography>
            <Tooltip title="Add new photo">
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
                        <Typography sx={{ fontWeight: 'bold' }}>Add new photo</Typography>
                        <form onSubmit={handleSubmit}>
                            <Stack spacing={2}>
                                <TextField
                                    label="Name"
                                    name="name"
                                    size="small"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    fullWidth
                                />
                                <TextField
                                    label="Author"
                                    name="author"
                                    type="string"
                                    size="small"
                                    required
                                    value={author}
                                    onChange={(e) => setAuthor(e.target.value)}
                                    fullWidth
                                />
                                <TextField
                                    label="URL"
                                    name="url"
                                    type="string"
                                    size="small"
                                    value={photoUrl}
                                    onChange={(e) => setPhotoUrl(e.target.value)}
                                    fullWidth
                                />
                                <InputLabel id="album-type-label" size="small" sx={{ mb: 2 }}>Album Type</InputLabel>
                                <Select
                                    labelId="album-type-label"
                                    id="album-type"
                                    name="type"
                                    label="Type"
                                    value={type}
                                    onChange={handleTypeChange}
                                    required
                                    fullWidth
                                    size="small"
                                >
                                    <MenuItem value={"birthday"}>Birthday</MenuItem>
                                    <MenuItem value={"family"}>Family</MenuItem>
                                    <MenuItem value={"wedding"}>Wedding</MenuItem>
                                </Select>
                                <InputLabel id="photo-album-label" size="small" sx={{ mb: 2 }}>Album</InputLabel>
                                <Select
                                    labelId="photo-album-label"
                                    id="photo-album"
                                    name="album"
                                    label="Album"
                                    value={album}
                                    onChange={handleAlbumChange}
                                    required
                                    fullWidth
                                    size="small"
                                >
                                    {albums.map((albumItem) => (
                                        <MenuItem
                                            key={albumItem.id}
                                            value={albumItem.id}>{albumItem.name}
                                        </MenuItem>
                                    ))}
                                </Select>
                                <Stack sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
                                    <InputLabel id="photo-featured-label" size="medium" sx={{ alignContent: 'center' }}>Featured</InputLabel>
                                    <Checkbox
                                        name="photo-featured"
                                        id="photo-featured"
                                        size="medium"
                                        checked={Boolean(featured)}
                                        onChange={handleFeaturedChange}
                                    />
                                </Stack>
                                <Button type="submit" variant="contained" fullWidth>
                                    Add Photo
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

function PhotosTable({ photos, onPhotoDeleted, onPhotoAdded }: PhotosTableProps) {
    const navigate = useNavigate();

    const handleDelete = async (id: string | number) => {
        if (window.confirm("Are you sure you want to delete this photo?")) {
            await fetch(`/api/photos/${id}/`, {
                method: 'DELETE',
            });
            if (onPhotoDeleted) onPhotoDeleted();
        }
    };
    console.log("photos columns: ", photos)
    const columns: GridColDef[] = [
        { field: 'id', headerName: 'ID', flex: 0.3, minWidth: 70, align: 'center', headerAlign: 'center' },
        { field: 'name', headerName: 'Name', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        { field: 'author', headerName: 'Author', flex: 1, minWidth: 200, align: 'center', headerAlign: 'center' },
        { field: 'album', headerName: 'Album', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        { field: 'featured', headerName: 'Featured', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        {
            field: 'actions',
            headerName: 'Actions',
            flex: 0.5,
            minWidth: 120,
            renderCell: (params) => (
                <>
                    <IconButton color="primary" onClick={() => navigate(`/photos/edit/${params.id}`)}>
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
    const rows = (Array.isArray(photos) ? photos : []).map((photo: Photo, index: number) => ({
        id: photo.id || `temp-${index}`,
        name: photo.name,
        author: photo.author,
        featured: photo.featured,
        url: photo.url,
        album: photo.album ? photo.album : "",
    }));
    console.log("photos: ", rows)

    return (
        <Paper sx={{ height: 500, width: '95%', marginTop: "1rem", mx: "4rem" }}>
            <DataGrid
                rows={rows}
                columns={columns}
                pageSizeOptions={[5, 10, 25]}
                initialState={{
                    pagination: {
                        paginationModel: {
                            pageSize: 10,
                        },
                    },
                }}
                slots={{ toolbar: () => <CustomPhotosToolBar onPhotoAdded={onPhotoAdded} /> }}
                showToolbar
                disableRowSelectionOnClick
            />
        </Paper>
    );
}

export default PhotosTable;
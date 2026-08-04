import { ChangeEvent, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { FormProps } from '../interfaces/Interfaces';
import Select, { SelectChangeEvent } from "@mui/material/Select";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import InputLabel from "@mui/material/InputLabel";
import SubmitButton from "./SubmitButton";
import Checkbox from "@mui/material/Checkbox";
import { Typography } from '@mui/material';
import { Album } from '../interfaces/Interfaces';

function PhotoForm({ action }: FormProps) {
    const navigate = useNavigate();
    const { id } = useParams();
    const [name, setName] = useState("");
    const [author, setAuthor] = useState("");
    const [featured, setFeatured] = useState<boolean>(false);
    const [type, setType] = useState<string>("wedding");
    const [album, setAlbum] = useState<string | number>("");
    const [albums, setAlbums] = useState<Album[]>([]);
    const [photoUrl, setPhotoUrl] = useState<string>("");

    const fetchAlbumsByType = useCallback(async (albumType: string) => {
        const url = albumType === '' ? "/api/albums/" : `/api/albums/?event=${albumType}`;
        try {
            const res = await fetch(url);
            const data = await res.json();
            setAlbums(data);
            if (action === 'create' && data.length > 0) {
                setAlbum(data[0].id || "");
            }
        } catch (err) {
            console.error("Error fetching albums: ", err);
        }
    }, [action]);

    const fetchAlbums = useCallback(async (albumId: string | number) => {
        const url = albumId === '' ? `/api/albums/` : `/api/albums/${albumId}`;
        try {
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error('No response from server');
            }
            const data = await res.json();
            setType(data.event || "");
        } catch (err) {
            console.log("Error fetching albums: ", err);
        }
    }, []);

    useEffect(() => {
        fetchAlbums(album);
    }, [fetchAlbums, album]);

    useEffect(() => {
        if (action === 'edit' && id) {
            fetch(`/api/photos/${id}/`)
                .then((res) => res.json())
                .then((data) => {
                    setName(data.name || "");
                    setAuthor(data.author || "");
                    setFeatured(data.featured || "");
                    setAlbum(data.album || "");
                    setPhotoUrl(data.url || "");
                });
        }
    }, []);

    // Initial fetch for albums based on the default 'type'
    useEffect(() => {
        fetchAlbumsByType(type);
    }, [fetchAlbumsByType, type]);

    // Called automatically by handleSubmit after validation
    const clientAction = async (formData: FormData) => {
        const payload = {
            name: formData.get('name'), // Backend views.py expects 'name'
            author: formData.get('author'),
            featured: featured,
            album: formData.get('album'),
            url: formData.get('url'),
        };

        const url = action === 'edit' ? `/api/photos/${id}` : "/api/photos/";
        const method = action === 'edit' ? "PUT" : "PoST";

        await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        navigate('/photos'); // Redirect back to list after success
    }

    // Handle event change in dropdown
    const handleAlbumChange = (event: SelectChangeEvent<string | number>) => {
        setAlbum(event.target.value as string);
    };

    const handleTypeChange = async (event: SelectChangeEvent) => {
        setType(event.target.value as string);
        fetchAlbumsByType(event.target.value as string);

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
    };

    const handleFeaturedChange = (event: ChangeEvent<HTMLInputElement>) => {
        setFeatured(event.target.checked);
    };

    return (
        <div style={{ padding: "2rem", fontFamily: "Arial" }}>
            <div style={{ display: 'flex', gap: 1, justifyContent: 'center', marginBottom: '1rem' }}>
                <Typography sx={{ fontWeight: 'medium', flex: 1, ml: 1 }}>
                    📷 Photos
                </Typography>
            </div>
            {/* Form handled by react-hook-form */}
            <Box sx={{ flexGrow: 1 }}>
                <Grid container spacing={2} sx={{ justifyContent: "center", alignItems: "center" }}>
                    <Grid size={12}>
                        <form action={clientAction} style={{ backgroundColor: "white" }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 1200, mx: 'auto', mb: 4 }}>
                                <TextField
                                    label="Name"
                                    name="name"
                                    size="small"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                                <TextField
                                    label="Author"
                                    name="author"
                                    type="string"
                                    size="small"
                                    required
                                    value={author}
                                    onChange={(e) => setAuthor(e.target.value)}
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
                                <InputLabel id="album-type-label" size="small">Album Type</InputLabel>
                                <Select
                                    labelId="album-type-label"
                                    id="album-type"
                                    name="type" // Add name attribute for FormData to pick it up
                                    label="Type"
                                    value={type}
                                    onChange={handleTypeChange}
                                    required
                                    fullWidth
                                    sx={{ width: '100%' }}
                                >
                                    <MenuItem value={"wedding"}>Wedding</MenuItem>
                                    <MenuItem value={"birthday"}>Birthday</MenuItem>
                                    <MenuItem value={"family"}>Family</MenuItem>
                                </Select>
                                <InputLabel id="album-label" size="small">Album Type</InputLabel>
                                <Select
                                    labelId="album-label"
                                    id="album-value"
                                    name="album" // Add name attribute for FormData to pick it up
                                    label="Album"
                                    value={album}
                                    onChange={handleAlbumChange}
                                    fullWidth
                                    required
                                    sx={{ width: '100%' }}
                                >
                                    {albums.map((albumItem) => (
                                        <MenuItem
                                            key={albumItem.id}
                                            value={albumItem.id}>{albumItem.name}
                                        </MenuItem>
                                    ))}
                                </Select>
                                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
                                    <InputLabel id="photo-featured-label" size="medium" sx={{ alignContent: 'center' }}>Featured</InputLabel>
                                    <Checkbox
                                        name="photo-featured"
                                        id="photo-featured"
                                        size="medium"
                                        checked={Boolean(featured)}
                                        onChange={handleFeaturedChange}
                                    />
                                </Box>
                            </Box>
                            <SubmitButton action={action} />
                        </form>
                    </Grid>
                </Grid>
            </Box>
            <Divider orientation="horizontal" variant="middle" flexItem sx={{ backgroundColor: "white", marginTop: "1rem" }} />
        </div>
    )
}

export default PhotoForm;
import React, { useState, useEffect, useRef, useCallback, ChangeEvent } from "react";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import Checkbox  from "@mui/material/Checkbox";
import SubmitButton from "../components/SubmitButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import { useParams, useNavigate } from "react-router-dom";

interface Photo {
    id?: number | string;
    album_id?: number | string;
    name: string;
    author: string;
    featured: string;
    url: string;    
}

interface Album {
    id?: number | string;
    name: string;
    event: string;
    author: string;
}

interface PhotoFormProps {
    action: 'create' | 'edit';
}

function Photos({ action }: PhotoFormProps) {
    const { id } = useParams();
    const navigate = useNavigate();
    const formRef = useRef<HTMLFormElement>(null);
    const [, setPhotos] = useState<Photo[]>([]);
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
            if (action === 'create' && data.length > 0) {
                setAlbum(data[0].id || "");
            }
        } catch (error) {
            console.error("Error fetching albums: ", error);
        }
    }, [action])

    useEffect(() => {
        if (action === 'edit' && id) {
            fetch(`/api/photos/${id}/`)
                .then((res) => res.json())
                .then((data) => {
                    setName(data.name || "");
                    setFeatured(data.featured || "false");
                    setAuthor(data.author || "");
                    setAlbum(data.album);
                    setPhotoUrl(data.url || "")
                });
        }
    }, [action, id]);

    // Initial fetch for albums based on the default 'type'
    useEffect(() => {
        fetchAlbumsByType(type);
    }, [fetchAlbumsByType, type]);

    // Called automatically by handleSubmit after validation
    const clientAction = async (formData: FormData) => {
        const payload = {
            name: formData.get('name'), // Backend views.py expects 'name'
            featured: featured,
            album: formData.get('album'),
            author: formData.get('author'),
            url: formData.get('url'),
        };
        console.log("payload: ", payload)
        const url = action === 'edit' ? `/api/photos/${id}/` : "/api/photos/";
        const method = action === 'edit' ? "PUT" : "POST";

        await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        navigate('/photos'); // Redirect back to list after success
    };

    // Handle change in album dropdown
    const handleAlbumChange = (event: SelectChangeEvent<string | number>) => {
        const albumId = event.target.value as string; 
        setAlbum(albumId);
    }

    // Handle featured change in checkbox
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

    return (
        <div style={{ padding: "2rem", fontFamily: "Arial" }}>
            <h1>📷 Photos</h1>
            {/* Form handled by react-hook-form */}
            <Box sx={{ flexGrow: 1 }}>
                <Grid container spacing={2} sx={{ justifyContent: "center", alignItems: "center" }}>
                    <Grid size={12}>
                        <form action={clientAction} style={{ backgroundColor: "white" }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 400, mx: 'auto', mb: 4 }}>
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
                                
                                <Box>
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
                                </Box>

                                <Box>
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
                                        {albums.map((albumItem)=> (
                                            <MenuItem 
                                                key={albumItem.id} 
                                                value={albumItem.id}>{albumItem.name}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </Box>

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
    );
}

export default Photos;

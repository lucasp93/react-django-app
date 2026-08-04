import { useNavigate, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { FormProps } from "../interfaces/Interfaces";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import InputLabel from "@mui/material/InputLabel";
import SubmitButton from "./SubmitButton";
import PhotoAlbumIcon from '@mui/icons-material/PhotoAlbum';
import { Typography } from '@mui/material';

function AlbumForm({ action }: FormProps) {
    const navigate = useNavigate();
    const { id } = useParams();
    const [name, setName] = useState("");
    const [event, setEvent] = useState("");
    const [author, setAuthor] = useState("");

    useEffect(() => {
        if (action === 'edit' && id) {
            fetch(`/api/albums/${id}/`)
                .then((res) => res.json())
                .then((data) => {
                    setName(data.name || "");
                    setEvent(data.event || "");
                    setAuthor(data.author || "");
                });
        }
    }, []);

    // Called automatically by handleSubmit after validation
    const clientAction = async (formData: FormData) => {
        const payload = {
            name: formData.get('name'), // Backend views.py expects 'name'
            event: formData.get('event'),
            author: formData.get('author'),
        };

        const url = action === 'edit' ? `/api/albums/${id}/` : '/api/albums/';
        const method = action === 'edit' ? "PUT" : "POST";

        await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        navigate('/albums'); // Redirect back to list after success
    };

    // Handle event change in dropdown
    const handleEventChange = (event: SelectChangeEvent) => {
        setEvent(event.target.value as string);
    };

    return (
        <div style={{ padding: "2rem", fontFamily: "Arial" }}>
            <div style={{ display: 'flex', gap: 1, justifyContent: 'center', marginBottom: '1rem' }}>
                <PhotoAlbumIcon sx={{ fontWeight: 'medium', ml: 1 }} />
                <Typography sx={{ fontWeight: 'medium', flex: 1, ml: 1 }}>
                    Albums
                </Typography>
            </div>
            {/* Form handled by react-hook-form */}
            <Box sx={{ flexGrow: 1 }}>
                <Grid container spacing={2} sx={{ justifyContent: "center", alignItems: "center" }}>
                    <Grid size={12}>
                        <form action={clientAction} style={{ backgroundColor: "white" }}>
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mb: 2 }}>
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
                                <InputLabel id="user-role-label" size="small">Event</InputLabel>
                                <Select
                                    labelId="album-event-label"
                                    id="album-event"
                                    name="event" // Add name attribute for FormData to pick it up
                                    label="Event"
                                    value={event}
                                    onChange={handleEventChange}
                                    required
                                    sx={{ width: 120 }}>
                                    <MenuItem value={"wedding"}>Wedding</MenuItem>
                                    <MenuItem value={"birthday"}>Birthday</MenuItem>
                                    <MenuItem value={"family"}>Family</MenuItem>
                                </Select>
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

export default AlbumForm;
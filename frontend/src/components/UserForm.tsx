import { useState, useEffect } from "react";
import SubmitButton from "./SubmitButton";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import TextField from "@mui/material/TextField";
import Select, { SelectChangeEvent } from "@mui/material/Select";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import { useParams, useNavigate } from "react-router-dom";
import { FormProps } from '../interfaces/Interfaces';


function UserForm({ action }: FormProps) {
    const { id } = useParams();
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<string>("user");

    useEffect(() => {
        if (action === 'edit' && id) {
            fetch(`/api/users/${id}/`)
                .then((res) => res.json())
                .then((data) => {
                    setUsername(data.username || data.name || "");
                    setEmail(data.email || "");
                    setRole(data.role || "user");
                });
        }
    }, [action, id]);

    // Called automatically by handleSubmit after validation
    const clientAction = async (formData: FormData) => {
        const payload = {
            username: formData.get('username'), // Backend views.py expects 'name'
            role: formData.get('role'),
            email: formData.get('email'),
        };

        const url = action === 'edit' ? `/api/users/${id}/` : "/api/users/";
        const method = action === 'edit' ? "PUT" : "POST";

        await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        navigate('/users'); // Redirect back to list after success
    };

    // Handle change in role dropdown
    const handleRoleChange = (event: SelectChangeEvent) => {
        setRole(event.target.value as string);
    }

    return (
        <div style={{ padding: "2rem", fontFamily: "Arial" }}>
            <h1>👥 Users</h1>
            {/* Form handled by react-hook-form */}
            <Box sx={{ flexGrow: 1 }}>
                <Grid container spacing={2} sx={{ justifyContent: "center", alignItems: "center" }}>
                    <Grid size={12}>
                        <form action={clientAction} style={{ backgroundColor: "white" }}>
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mb: 2 }}>
                                <TextField
                                    label="Username"
                                    name="username"
                                    size="small"
                                    required
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                />
                                <TextField
                                    label="Email"
                                    name="email"
                                    type="email"
                                    size="small"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                                <InputLabel id="user-role-label" size="small">Role</InputLabel>
                                <Select
                                    labelId="user-role-label"
                                    id="user-role"
                                    name="role" // Add name attribute for FormData to pick it up
                                    label="Role"
                                    value={role}
                                    onChange={handleRoleChange}
                                    required
                                    sx={{ width: 120 }}>
                                    <MenuItem value={"admin"}>Admin</MenuItem>
                                    <MenuItem value={"editor"}>Editor</MenuItem>
                                    <MenuItem value={"user"}>User</MenuItem>
                                </Select>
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

export default UserForm;

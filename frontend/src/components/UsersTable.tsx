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
import { User } from '../interfaces/Interfaces';

interface UsersTableProps {
    users: User[];
    onUserDeleted?: () => void;
    onUserAdded?: () => void;
}

function CustomUserToolBar({ onUserAdded }: { onUserAdded?: () => void }) {
    const apiRef = useGridApiContext();
    const [newPanelOpen, setNewPanelOpen] = React.useState(false);
    const newPanelTriggerRef = React.useRef<HTMLButtonElement>(null);
    const [role, setRole] = useState<string>("user");

    const handleClose = () => {
        setNewPanelOpen(false);
    };

    const handleRoleChange = (event: SelectChangeEvent) => {
        setRole(event.target.value as string);
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        const formData = new FormData(event.target as HTMLFormElement);
        const newUserPayload = {
            // Assuming the backend expects 'name' for the username field,
            // based on the UserForm.tsx implementation where formData.get('username') is mapped to 'name'.
            username: formData.get('username'), 
            email: formData.get('email'),
            role: formData.get('role'),
        };

        try {
            const response = await fetch('/api/users/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(newUserPayload),
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            if (onUserAdded) onUserAdded(); // Trigger re-fetch of users
            handleClose();
        } catch (error) {
            console.error("Failed to add user:", error);
        }
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            handleClose();
        }
    };

    return (
        <Toolbar>
            <Typography sx={{ fontWeight: 'medium', flex: 1, ml: 2 }}>
                Users
            </Typography>
            <Tooltip title="Add new user">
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
                        <Typography sx={{ fontWeight: 'bold' }}>Add new user</Typography>
                        <form onSubmit={handleSubmit}>
                            <Stack spacing={2}>
                                <TextField
                                    label="Username"
                                    type='string'
                                    name="username" // Changed to 'username' for consistency with UserForm and payload
                                    size="small"
                                    autoFocus
                                    fullWidth
                                    required
                                />
                                <TextField
                                    label="Email"
                                    type="email" // Changed type to 'email' for better validation
                                    name="email"
                                    size="small"
                                    fullWidth
                                    required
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
                                <Button type="submit" variant="contained" fullWidth>
                                    Add User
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

function UsersTable({ users, onUserDeleted, onUserAdded }: UsersTableProps) {
    const navigate = useNavigate();

    const handleDelete = async (id: string | number) => {
        if (window.confirm("Are you sure you want to delete this user?")) {
            await fetch(`/api/users/${id}/`, {
                method: 'DELETE',
            });
            if (onUserDeleted) onUserDeleted();
        }
    };

    const columns: GridColDef[] = [
        { field: 'id', headerName: 'ID', flex: 0.3, minWidth: 70, align: 'center', headerAlign: 'center' },
        { field: 'username', headerName: 'Username', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        { field: 'email', headerName: 'Email', flex: 1, minWidth: 200, align: 'center', headerAlign: 'center' },
        { field: 'role', headerName: 'Role', flex: 1, minWidth: 150, editable: true, align: 'center', headerAlign: 'center' },
        {
            field: 'actions',
            headerName: 'Actions',
            flex: 0.5,
            minWidth: 120,
            renderCell: (params) => (
                <>
                    <IconButton color="primary" onClick={() => navigate(`/users/edit/${params.id}`)}>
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
    const rows = (Array.isArray(users) ? users : []).map((user: User, index: number) => ({
        id: user.id || `temp-${index}`,
        username: user.username,
        email: user.email,
        role: user.role,
    }));
    console.log("users: ", rows)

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
                slots={{ toolbar: () => <CustomUserToolBar onUserAdded={onUserAdded} /> }}
                showToolbar
                disableRowSelectionOnClick
            />
        </Paper>
    );
}

export default UsersTable;
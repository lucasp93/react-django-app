import { useEffect, useState } from 'react';
import { GridColDef } from '@mui/x-data-grid';
import { Album } from '../interfaces/Interfaces';
import { FieldConfig, FieldOption } from './types';

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString() : '');

export const EVENT_OPTIONS: FieldOption[] = [
    { value: 'wedding', label: 'Wedding' },
    { value: 'birthday', label: 'Birthday' },
    { value: 'family', label: 'Family' },
];

const ROLE_OPTIONS: FieldOption[] = [
    { value: 'admin', label: 'Admin' },
    { value: 'editor', label: 'Editor' },
    { value: 'user', label: 'User' },
];

export const USER_FIELDS: FieldConfig[] = [
    { name: 'username', label: 'Username', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'role', label: 'Role', type: 'select', required: true, options: ROLE_OPTIONS },
    { name: 'first_name', label: 'First name' },
    { name: 'last_name', label: 'Last name' },
    { name: 'phone', label: 'Phone' },
    { name: 'password', label: 'Password', type: 'password', required: true },
];

export const USER_COLUMNS: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'username', headerName: 'Username', flex: 1, minWidth: 130 },
    { field: 'email', headerName: 'Email', flex: 1.4, minWidth: 180 },
    { field: 'first_name', headerName: 'First name', flex: 1, minWidth: 110 },
    { field: 'last_name', headerName: 'Last name', flex: 1, minWidth: 110 },
    { field: 'role', headerName: 'Role', width: 90 },
    { field: 'date_joined', headerName: 'Joined', width: 110, valueFormatter: formatDate },
];

export const ALBUM_FIELDS: FieldConfig[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'event', label: 'Event', type: 'select', required: true, options: EVENT_OPTIONS },
    { name: 'author', label: 'Author', required: true },
];

export const ALBUM_COLUMNS: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'name', headerName: 'Name', flex: 1, minWidth: 150 },
    { field: 'event', headerName: 'Event', width: 120 },
    { field: 'author', headerName: 'Author', flex: 1, minWidth: 150 },
    { field: 'created_at', headerName: 'Created', width: 110, valueFormatter: formatDate },
];

export function photoFields(albumOptions: FieldOption[]): FieldConfig[] {
    return [
        { name: 'name', label: 'Name', required: true },
        { name: 'author', label: 'Author', required: true },
        { name: 'url', label: 'Image URL', type: 'url', required: true },
        { name: 'album', label: 'Album', type: 'select', required: true, options: albumOptions },
        { name: 'featured', label: 'Featured', type: 'checkbox' },
    ];
}

export function photoColumns(albumOptions: FieldOption[]): GridColDef[] {
    return [
        { field: 'id', headerName: 'ID', width: 70 },
        { field: 'name', headerName: 'Name', flex: 1, minWidth: 130 },
        { field: 'author', headerName: 'Author', flex: 1, minWidth: 120 },
        {
            field: 'album',
            headerName: 'Album',
            flex: 1,
            minWidth: 120,
            valueGetter: (value: number) =>
                albumOptions.find((option) => option.value === String(value))?.label ?? value,
        },
        { field: 'featured', headerName: 'Featured', type: 'boolean', width: 90 },
        { field: 'url', headerName: 'Image URL', flex: 1.5, minWidth: 180 },
        { field: 'created_at', headerName: 'Created', width: 110, valueFormatter: formatDate },
    ];
}

/** All albums, also as select options for choosing the one a photo belongs to. */
export function useAlbumOptions() {
    const [albums, setAlbums] = useState<Album[] | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        fetch('/api/albums/')
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then(setAlbums)
            .catch(() => setError('Could not load the album list.'));
    }, []);

    const options: FieldOption[] = (albums ?? []).map((album) => ({ value: String(album.id), label: album.name }));

    return { albums, options, error };
}

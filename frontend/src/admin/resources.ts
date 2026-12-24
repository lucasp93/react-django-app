import { useEffect, useState } from 'react';
import { GridColDef } from '@mui/x-data-grid';
import i18n from '../i18n';
import { Album, FieldConfig, FieldOption, LabeledOption, Translate } from '../interfaces/Interfaces';
import { getSettings, optionLabel } from '../settings/settingsStore';

// Every function takes the `t` of useTranslation(), so that the labels follow the chosen language.

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString() : '');

const toOptions = (list: LabeledOption[]): FieldOption[] =>
    list.map(({ value }) => ({ value, label: optionLabel(list, value) }));

export const eventOptions = (): FieldOption[] => toOptions(getSettings().album_types);

const roleOptions = (): FieldOption[] => toOptions(getSettings().roles);

/** Shows the label of a value the API sends, or the value itself if it is unknown. */
const labelOf = (options: FieldOption[]) => (value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

export const userFields = (t: Translate): FieldConfig[] => [
    { name: 'username', label: t('resources.username'), required: true },
    { name: 'email', label: t('resources.email'), type: 'email', required: true },
    { name: 'role', label: t('resources.role'), type: 'select', required: true, options: roleOptions() },
    { name: 'first_name', label: t('resources.firstName') },
    { name: 'last_name', label: t('resources.lastName') },
    { name: 'phone', label: t('resources.phone') },
    { name: 'password', label: t('resources.password'), type: 'password', required: true },
];

export const userColumns = (t: Translate): GridColDef[] => [
    { field: 'id', headerName: t('resources.id'), width: 70 },
    { field: 'username', headerName: t('resources.username'), flex: 1, minWidth: 130 },
    { field: 'email', headerName: t('resources.email'), flex: 1.4, minWidth: 180 },
    { field: 'first_name', headerName: t('resources.firstName'), flex: 1, minWidth: 110 },
    { field: 'last_name', headerName: t('resources.lastName'), flex: 1, minWidth: 110 },
    { field: 'role', headerName: t('resources.role'), width: 120, valueFormatter: labelOf(roleOptions()) },
    { field: 'date_joined', headerName: t('resources.joined'), width: 110, valueFormatter: formatDate },
];

export const albumFields = (t: Translate): FieldConfig[] => [
    { name: 'name', label: t('resources.name'), required: true },
    { name: 'event', label: t('resources.event'), type: 'select', required: true, options: eventOptions() },
    { name: 'author', label: t('resources.author'), required: true },
];

export const albumColumns = (t: Translate): GridColDef[] => [
    { field: 'id', headerName: t('resources.id'), width: 70 },
    { field: 'name', headerName: t('resources.name'), flex: 1, minWidth: 150 },
    { field: 'event', headerName: t('resources.event'), width: 120, valueFormatter: labelOf(eventOptions()) },
    { field: 'author', headerName: t('resources.author'), flex: 1, minWidth: 150 },
    { field: 'created_at', headerName: t('resources.created'), width: 110, valueFormatter: formatDate },
];

/** In the order of the form: the image goes last, in a row of its own. */
export function photoFields(t: Translate, albumOptions: FieldOption[]): FieldConfig[] {
    return [
        { name: 'name', label: t('resources.name'), required: true },
        { name: 'author', label: t('resources.author'), required: true },
        { name: 'album', label: t('resources.album'), type: 'select', required: true, options: albumOptions },
        { name: 'featured', label: t('resources.featured'), type: 'checkbox' },
        { name: 'cover', label: t('resources.cover'), type: 'checkbox' },
        { name: 'url', label: t('resources.image'), type: 'image', required: true },
    ];
}

export function photoColumns(t: Translate, albumOptions: FieldOption[]): GridColDef[] {
    return [
        { field: 'id', headerName: t('resources.id'), width: 70 },
        { field: 'name', headerName: t('resources.name'), flex: 1, minWidth: 130 },
        { field: 'author', headerName: t('resources.author'), flex: 1, minWidth: 120 },
        {
            field: 'album',
            headerName: t('resources.album'),
            flex: 1,
            minWidth: 120,
            valueGetter: (value: number) =>
                albumOptions.find((option) => option.value === String(value))?.label ?? value,
        },
        { field: 'featured', headerName: t('resources.featured'), type: 'boolean', width: 90 },
        { field: 'cover', headerName: t('resources.cover'), type: 'boolean', width: 110 },
        { field: 'url', headerName: t('resources.image'), flex: 1.5, minWidth: 180 },
        { field: 'created_at', headerName: t('resources.created'), width: 110, valueFormatter: formatDate },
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
            .catch(() => setError(i18n.t('resources.albumListError')));
    }, []);

    const options: FieldOption[] = (albums ?? []).map((album) => ({ value: String(album.id), label: album.name }));

    return { albums, options, error };
}

import { renderHook, waitFor } from '@testing-library/react';
import type { GridColDef } from '@mui/x-data-grid';
import { deferred, mockApi, networkError, reply, requests } from '../../test/api';
import { makeAlbum } from '../../test/fixtures';
import {
    ALBUM_COLUMNS,
    ALBUM_FIELDS,
    EVENT_OPTIONS,
    USER_COLUMNS,
    USER_FIELDS,
    photoColumns,
    photoFields,
    useAlbumOptions,
} from './resources';
import type { FieldConfig } from './types';

const OPTIONS = [{ value: '1', label: 'Summer' }];

const summary = (fields: FieldConfig[]) =>
    fields.map(({ name, type = 'text', required = false }) => [name, type, required]);
const names = (columns: GridColDef[]) => columns.map(({ field }) => field);

it('offers the events of the API', () => {
    expect(EVENT_OPTIONS.map(({ value }) => value)).toEqual(['wedding', 'birthday', 'family']);
});

describe('users', () => {
    it('has the fields the API takes', () => {
        expect(summary(USER_FIELDS)).toEqual([
            ['username', 'text', true],
            ['email', 'email', true],
            ['role', 'select', true],
            ['first_name', 'text', false],
            ['last_name', 'text', false],
            ['phone', 'text', false],
            ['password', 'password', true],
        ]);
    });

    it('offers the roles of the API', () => {
        const role = USER_FIELDS.find(({ name }) => name === 'role');
        expect(role?.options?.map(({ value }) => value)).toEqual(['admin', 'editor', 'user']);
    });

    it('never lists passwords', () => {
        expect(names(USER_COLUMNS)).toEqual(['id', 'username', 'email', 'first_name', 'last_name', 'role', 'date_joined']);
    });
});

describe('albums', () => {
    it('has the fields the API takes', () => {
        expect(summary(ALBUM_FIELDS)).toEqual([['name', 'text', true], ['event', 'select', true], ['author', 'text', true]]);
        expect(ALBUM_FIELDS[1].options).toBe(EVENT_OPTIONS);
    });

    it('lists its columns', () => {
        expect(names(ALBUM_COLUMNS)).toEqual(['id', 'name', 'event', 'author', 'created_at']);
    });
});

describe('photos', () => {
    it('has the fields the API takes', () => {
        const fields = photoFields(OPTIONS);
        expect(summary(fields)).toEqual([
            ['name', 'text', true],
            ['author', 'text', true],
            ['url', 'url', true],
            ['album', 'select', true],
            ['featured', 'checkbox', false],
        ]);
        expect(fields[3].options).toBe(OPTIONS);
    });

    it('lists its columns', () => {
        expect(names(photoColumns(OPTIONS))).toEqual(['id', 'name', 'author', 'album', 'featured', 'url', 'created_at']);
    });

    it.each([[1, 'Summer'], [9, 9]])('shows album %s as %s', (id, shown) => {
        const column = photoColumns(OPTIONS).find(({ field }) => field === 'album')!;
        const getValue = column.valueGetter as unknown as (value: number) => unknown;
        expect(getValue(id)).toBe(shown);
    });
});

describe.each([
    ['date_joined', USER_COLUMNS],
    ['created_at', ALBUM_COLUMNS],
    ['created_at', photoColumns(OPTIONS)],
] as [string, GridColDef[]][])('the %s column (%#)', (field, columns) => {
    const format = columns.find((column) => column.field === field)!.valueFormatter as unknown as (value: string | null) => string;

    it('shows a local date, or nothing', () => {
        expect(format('2026-03-15T12:00:00Z')).toBe(new Date('2026-03-15T12:00:00Z').toLocaleDateString());
        expect(format(null)).toBe('');
    });
});

describe('useAlbumOptions', () => {
    it('loads the albums as options', async () => {
        const albums = [makeAlbum(), makeAlbum({ id: 2, name: 'Winter' })];
        mockApi({ 'GET /api/albums/': albums });
        const { result } = renderHook(() => useAlbumOptions());
        await waitFor(() => expect(result.current.albums).toEqual(albums));
        expect(result.current.options).toEqual([...OPTIONS, { value: '2', label: 'Winter' }]);
        expect(result.current.error).toBe('');
        expect(requests()).toHaveLength(1);
    });

    it('has no options while loading', async () => {
        const albums = deferred();
        mockApi({ 'GET /api/albums/': albums.handler });
        const { result } = renderHook(() => useAlbumOptions());
        expect(result.current.albums).toBeNull();
        expect(result.current.options).toEqual([]);
        albums.resolve([]);
        await waitFor(() => expect(result.current.albums).toEqual([]));
    });

    it.each([
        ['a server error', reply(500, [])],
        ['a network error', networkError],
    ])('reports %s', async (_, response) => {
        mockApi({ 'GET /api/albums/': response });
        const { result } = renderHook(() => useAlbumOptions());
        await waitFor(() => expect(result.current.error).toBe('Could not load the album list.'));
    });
});

import AdminResourcePage from '../admin/AdminResourcePage';
import { ALBUM_COLUMNS, ALBUM_FIELDS } from '../admin/resources';

function AdminAlbums() {
    return (
        <AdminResourcePage
            title="Albums"
            noun="album"
            endpoint="/api/albums/"
            fields={ALBUM_FIELDS}
            columns={ALBUM_COLUMNS}
            deleteWarning="All of its photos will be deleted too."
        />
    );
}

export default AdminAlbums;

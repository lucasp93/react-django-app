import AdminResourcePage from '../admin/AdminResourcePage';
import { photoColumns, photoFields, useAlbumOptions } from '../admin/resources';

function AdminPhotos() {
    const { options, error } = useAlbumOptions();

    return (
        <AdminResourcePage
            title="Photos"
            noun="photo"
            endpoint="/api/photos/"
            fields={photoFields(options)}
            columns={photoColumns(options)}
            loadError={error}
        />
    );
}

export default AdminPhotos;

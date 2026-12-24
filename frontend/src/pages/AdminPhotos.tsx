import { useTranslation } from 'react-i18next';
import AdminResourcePage from '../admin/AdminResourcePage';
import { photoColumns, photoFields, useAlbumOptions } from '../admin/resources';
import { PHOTO_FORM_GRID } from '../constants/app.constant';

function AdminPhotos() {
    const { t } = useTranslation();
    const { options, error } = useAlbumOptions();

    return (
        <AdminResourcePage
            title={t('adminPhotosPage.title')}
            noun={t('adminPhotosPage.noun')}
            nounGender={t('adminPhotosPage.nounGender')}
            endpoint="/api/photos/"
            fields={photoFields(t, options)}
            columns={photoColumns(t, options)}
            toggles={[{ field: 'featured' }, { field: 'cover', lockedWhenOn: true }]}
            loadError={error}
            formGridClassName={PHOTO_FORM_GRID}
        />
    );
}

export default AdminPhotos;

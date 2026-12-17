import { useTranslation } from 'react-i18next';
import AdminResourcePage from '../admin/AdminResourcePage';
import { albumColumns, albumFields } from '../admin/resources';

function AdminAlbums() {
    const { t } = useTranslation();
    return (
        <AdminResourcePage
            title={t('adminAlbumsPage.title')}
            noun={t('adminAlbumsPage.noun')}
            nounGender={t('adminAlbumsPage.nounGender')}
            endpoint="/api/albums/"
            fields={albumFields(t)}
            columns={albumColumns(t)}
            deleteWarning={t('adminAlbumsPage.deleteWarning')}
        />
    );
}

export default AdminAlbums;

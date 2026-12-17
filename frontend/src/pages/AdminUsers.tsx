import { useTranslation } from 'react-i18next';
import AdminResourcePage from '../admin/AdminResourcePage';
import { userColumns, userFields } from '../admin/resources';

function AdminUsers() {
    const { t } = useTranslation();
    return (
        <AdminResourcePage
            title={t('adminUsersPage.title')}
            noun={t('adminUsersPage.noun')}
            nounGender={t('adminUsersPage.nounGender')}
            endpoint="/api/users/"
            fields={userFields(t)}
            columns={userColumns(t)}
        />
    );
}

export default AdminUsers;

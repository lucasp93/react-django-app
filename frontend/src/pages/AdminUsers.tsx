import AdminResourcePage from '../admin/AdminResourcePage';
import { USER_COLUMNS, USER_FIELDS } from '../admin/resources';

function AdminUsers() {
    return <AdminResourcePage title="Users" noun="user" endpoint="/api/users/" fields={USER_FIELDS} columns={USER_COLUMNS} />;
}

export default AdminUsers;

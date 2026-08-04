import { useEffect, useState } from 'react';
import UsersTable from '../components/UsersTable';

interface User {
    id?: number | string;
    username: string;
    role: string;
    email: string;
}

function UserList (){
    const [users, setUsers] = useState<User[]>([]);

    const fetchUsers = () => {
        fetch('/api/users/')
            .then((res) => res.json())
            .then((data) => setUsers(data))
    };

    // Fetch users from backend on load
    useEffect(fetchUsers, []);
    
    return (
        <UsersTable users={users} onUserDeleted={fetchUsers} onUserAdded={fetchUsers} />
    )
}

export default UserList;
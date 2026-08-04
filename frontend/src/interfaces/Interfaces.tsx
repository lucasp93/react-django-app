
export interface Photo {
    id?: number | string;
    album?: number | string;
    name: string;
    author: string;
    featured: string;
    url: string;    
}

export interface Album {
    id?: number | string;
    name: string;
    event: string;
    author: string;
}

export interface User {
    id?: number | string;
    username: string;
    role: string;
    email: string;
}

export interface FormProps {
    action: 'create' | 'edit';
}
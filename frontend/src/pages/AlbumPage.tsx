import { useEffect, useState } from 'react';
import AlbumsTable from '../components/AlbumsTable';

interface Album {
    id?: number | string;
    name: string;
    event: string;
    author: string;
}

function AlbumPage (){
    const [albums, setAlbums] = useState<Album[]>([]);

    const fetchAlbums = () => {
        fetch('/api/albums/')
            .then((res) => res.json())
            .then((data) => setAlbums(data))
    };

    // Fetch users from Python on load
    useEffect(fetchAlbums, []);

    return (
        <AlbumsTable albums={albums} onAlbumDeleted={fetchAlbums} onAlbumAdded={fetchAlbums} />
    )
}

export default AlbumPage;
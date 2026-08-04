import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Container } from "@mui/material";
import AlbumGalleryItems from './AlbumGalleryItems';
import { Album } from '../interfaces/Interfaces';

function AlbumGallery() {
    const { event } = useParams<{ event: string }>();
    const [albums, setAlbums] = useState<Album[]>([]);

    const fetchAlbums = useCallback(() => {
        const url = event ? `/api/albums/?event=${event}` : '/api/albums/';
        fetch(url)
            .then((res) => res.json())
            .then((data) => setAlbums(data))
    }, [event]);
    
    useEffect(() => {
        fetchAlbums();
    }, [fetchAlbums]);

    return (
        //<AlbumGallery albums={albums} onAlbumAdded={fetchAlbums} />
        <Container maxWidth="xl" sx={{ py: 5, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '2rem' }}>
            {albums.map((album) => (
                <AlbumGalleryItems key={album.id} album={album} />
            ))}
        </Container>
    )
}

export default AlbumGallery;
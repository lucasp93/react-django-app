import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Photo } from '../interfaces/Interfaces';
import { Container } from "@mui/material";
import PhotoGalleryItem from '../components/PhotoGalleryItem';

function AlbumPhotosPage() {
    const { album_id } = useParams<{ album_id: string }>();
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [loading, setLoading] =useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchPhotos = async () => {
            const url = album_id ? `/api/photos/?album_id=${album_id}` : '/api/photos/';
            try {
                const response = await fetch(url)
                if (!response.ok) {
                    throw new Error('No response from server');
                }
                const data: Photo[] = await response.json();
                setPhotos(data);
            } catch(err) {
                // Hanlde error
                if (err instanceof Error) {
                    setError(err.message);
                } else {
                    setError("An unknown error ocurred");
                }
            } finally {
                setLoading(false);
            };
        }
        fetchPhotos();
    }, [album_id]);

    if (loading) return <p>Loading items...</p>;
    if (error) return <p>Error: {error}</p>;

    return (
        <Container maxWidth="xl" sx={{ py: 5, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '2rem' }}>
            {(photos.length > 0) ?
                photos.map((photo) => {
                    return (
                        <PhotoGalleryItem
                            key={photo.id}
                            imageUrl={photo.url}
                            name={photo.name}
                        />
                    )
                })
                :
                <h1>No photos found</h1>
            }
        </Container>
    )
}

export default AlbumPhotosPage
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Alert, Button, Typography } from "@mui/material";
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../auth/AuthContext';
import AlbumGalleryItems from './AlbumGalleryItems';
import CardGrid from './CardGrid';
import { Album } from '../interfaces/Interfaces';

function AlbumGalleryContent({ event }: { event?: string }) {
    const [albums, setAlbums] = useState<Album[] | null>(null);
    const [error, setError] = useState('');
    const { isAdmin } = useAuth();
    const { pathname } = useLocation();

    useEffect(() => {
        let stale = false;
        const url = event ? `/api/albums/?event=${event}` : '/api/albums/';
        fetch(url)
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data) => {
                if (!Array.isArray(data)) throw new Error();
                if (!stale) setAlbums(data);
            })
            .catch(() => {
                if (!stale) setError('Could not load the albums.');
            });
        return () => {
            stale = true;
        };
    }, [event]);

    return (
        <div className="my-auto flex w-full flex-col gap-4">
            {isAdmin && (
                <div className="flex justify-end">
                    <Button
                        component={Link}
                        to="/albums/new"
                        state={{ from: pathname, event }}
                        variant="contained"
                        startIcon={<AddIcon />}
                    >
                        Add album
                    </Button>
                </div>
            )}
            <Typography variant="h5" component="h1" className="py-8 text-center capitalize">{event ?? 'Albums'}</Typography>
            {error && <Alert severity="error">{error}</Alert>}
            {albums?.length === 0 && <Typography variant="h5" component="p" className="py-8 text-center">No albums found</Typography>}
            <CardGrid>
                {albums?.map((album) => (
                    <AlbumGalleryItems key={album.id} album={album} />
                ))}
            </CardGrid>
        </div>
    )
}

function AlbumGallery() {
    const { event } = useParams<{ event: string }>();
    // Start over for each event, so that the albums of another are never shown under its title.
    return <AlbumGalleryContent key={event ?? ''} event={event} />;
}

export default AlbumGallery;
import { useEffect, useState, useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Button, Typography } from "@mui/material";
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../auth/AuthContext';
import AlbumGalleryItems from './AlbumGalleryItems';
import { Album } from '../interfaces/Interfaces';

function AlbumGallery() {
    const { event } = useParams<{ event: string }>();
    const [albums, setAlbums] = useState<Album[] | null>(null);
    const { isAdmin } = useAuth();
    const { pathname } = useLocation();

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
        <div className="flex w-full flex-col gap-4">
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
            <Typography variant="h5" component="p" className="py-8 text-center capitalize">{event}</Typography>
            {albums?.length === 0 && <Typography variant="h5" component="p" className="py-8 text-center">No albums found</Typography>}
            <div className="grid w-full gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 2xl:grid-cols-4">
                {albums?.map((album) => (
                    <AlbumGalleryItems key={album.id} album={album} />
                ))}
            </div>
        </div>
    )
}

export default AlbumGallery;
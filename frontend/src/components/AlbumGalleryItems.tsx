import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardActionArea, Typography } from "@mui/material";
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import { Album, Photo } from '../interfaces/Interfaces';

function AlbumGalleryItems({ album }: { album: Album }) {
    const [cover, setCover] = useState<Photo | undefined>();

    useEffect(() => {
        fetch(`/api/photos/?album_id=${album.id}`)
            .then((response) => (response.ok ? response.json() : []))
            .then((photos: Photo[]) => setCover(photos.find((photo) => photo.featured) ?? photos[0]))
            .catch(() => setCover(undefined)); // The card shows its placeholder.
    }, [album.id]);

    return (
        <Card className="rounded-lg shadow-md transition-shadow hover:shadow-xl">
            <CardActionArea component={Link} to={`/albums/${album.id}`} className="flex h-full flex-col items-stretch justify-start">
                <div className="flex aspect-4/3 items-center justify-center bg-gray-100">
                    {cover
                        ? <img src={cover.url} alt={album.name} className="size-full object-cover" />
                        : <PhotoLibraryIcon className="text-6xl text-gray-300" />}
                </div>
                <div className="p-4 text-center">
                    <Typography variant="h6" component="h2" className="wrap-anywhere">{album.name}</Typography>
                    <Typography variant="body2" className="wrap-anywhere text-gray-600">Author: {album.author}</Typography>
                </div>
            </CardActionArea>
        </Card>
    );
}

export default AlbumGalleryItems;

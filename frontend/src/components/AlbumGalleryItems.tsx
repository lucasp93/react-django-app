import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardActionArea, CardMedia, CardContent, Typography } from "@mui/material";
import { Album } from '../interfaces/Interfaces';
import { Photo } from '../interfaces/Interfaces';

interface AlbumTableProps {
    album: Album;
}

// function AlbumGalleryFeaturedPhotos({ album }: AlbumTableProps) {
//     const photoUrl = ""
//     //fetch data
//     return photoUrl
// }

//function AlbumGalleryItems({ albums }: AlbumTableProps) {
function AlbumGalleryItems({ album }: AlbumTableProps) {
    const navigate = useNavigate();
    const [featuredPhoto, setFeaturedPhoto] = useState<Photo[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        const fetchFeaturedPhotos = async () => {
            const url = album ? `/api/photos/?album_id=${album.id}` : '/api/photos/';
            try {
                const response = await fetch(url)
                if (!response.ok) {
                    throw new Error('No response from server');
                }
                const data: Photo[] = await response.json();
                const photoFilter = data.filter(data => data.featured);
                if (photoFilter.length === 0) {
                    setFeaturedPhoto(data);
                }
                setFeaturedPhoto(photoFilter);
            } catch(err){
                // Handle error
                if (err instanceof Error){
                    setError(err.message);
                } else {
                    setError("An unknown error ocurred");
                }
            } finally {
                setLoading(false);
            };
        }
        fetchFeaturedPhotos();
    }, [album]);

    return (
        //<Container maxWidth="xl" sx={{ py: 5, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '2rem' }}>
        //   {albums.map((album) => (
        <Card key={album.id} data-id={album.id} sx={{ maxWidth: 400 }} onClick={() => navigate(`/albums/${album.id}`)}>
            <CardActionArea>
                <CardMedia
                    component="img"
                    height="140"
                    width="240"
                    alt={album.name}
                    src={featuredPhoto.length > 0 ? featuredPhoto[0].url : ""}
                />
                <CardContent>
                    <Typography gutterBottom variant="h5" component="div" align="center">
                        {album.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" align="center">
                        Author: {album.author}
                    </Typography>
                </CardContent>
            </CardActionArea>
        </Card>
        //))}
        //</Container>
    );
}

export default AlbumGalleryItems;
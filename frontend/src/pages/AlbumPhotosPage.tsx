import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Button, Typography } from "@mui/material";
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../auth/AuthContext';
import PhotoGrid from '../components/PhotoGrid';
import { Album } from '../interfaces/Interfaces';

function AlbumPhotosPage() {
    const { t } = useTranslation();
    const { album_id } = useParams<{ album_id: string }>();
    const { isAdmin } = useAuth();
    const [album, setAlbum] = useState<Album | null>(null);

    useEffect(() => {
        let stale = false;
        fetch(`/api/albums/${album_id}/`)
            .then((response) => (response.ok ? response.json() : null))
            .catch(() => null) // The photos are still useful without the title.
            .then((data) => {
                if (!stale) setAlbum(data);
            });
        return () => {
            stale = true;
        };
    }, [album_id]);

    return (
        <PhotoGrid
            endpoint={`/api/photos/?album_id=${album_id}`}
            emptyMessage={t('albumPhotosPage.empty')}
            canSetCover={isAdmin}
            header={
                <>
                    {isAdmin && (
                        <div className="flex justify-end">
                            <Button
                                component={Link}
                                to={`/albums/${album_id}/photos/new`}
                                variant="contained"
                                startIcon={<AddIcon />}
                            >
                                {t('albumPhotosPage.addPhoto')}
                            </Button>
                        </div>
                    )}
                    {/* Keeps its height while loading, so that the photos do not jump. */}
                    <Typography variant="h4" component="h1" className="min-h-[1.235em] text-center wrap-anywhere">
                        {album?.name}
                    </Typography>
                </>
            }
        />
    );
}

export default AlbumPhotosPage;

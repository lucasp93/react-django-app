import { ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import { useAuth } from '../auth/AuthContext';
import SizeDialog from '../cart/SizeDialog';
import { Photo } from '../interfaces/Interfaces';
import CardGrid from './CardGrid';
import PhotoGalleryItem from './PhotoGalleryItem';
import PhotoViewer from './PhotoViewer';

interface PhotoGridProps {
    /** API URL returning the photos to show. */
    endpoint: string;
    emptyMessage: string;
    /** Drop a photo from the grid once it is no longer a favorite. */
    favoritesOnly?: boolean;
    /** Content above the photos. */
    header?: ReactNode;
}

function PhotoGridContent({ endpoint, emptyMessage, favoritesOnly = false, header }: PhotoGridProps) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [photos, setPhotos] = useState<Photo[] | null>(null);
    const [error, setError] = useState('');
    const [choosingSize, setChoosingSize] = useState<Photo | null>(null);
    const [viewing, setViewing] = useState<Photo | null>(null);
    const [pendingIds, setPendingIds] = useState<Photo['id'][]>([]);

    useEffect(() => {
        let stale = false;
        apiFetch(endpoint)
            .then(async (response) => {
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setPhotos(data);
                else setError(errorMessage(data, 'Could not load the photos.'));
            })
            .catch(() => {
                if (!stale) setError('Could not load the photos.');
            });
        return () => {
            stale = true;
        };
    }, [endpoint]);

    const toggleFavorite = async (photo: Photo) => {
        const goToLogin = () => navigate('/login', { state: { from: pathname } });
        if (!user) {
            goToLogin();
            return;
        }

        const isFavorite = !photo.is_favorite;
        setError('');
        setPendingIds((ids) => [...ids, photo.id]);
        try {
            const response = await apiFetch(`/api/photos/${photo.id}/favorite/`, {
                method: isFavorite ? 'PUT' : 'DELETE',
            });
            if (response.status === 401) {
                goToLogin();
                return;
            }
            if (!response.ok) {
                setError(errorMessage(await response.json().catch(() => null), 'Could not update your favorites.'));
                return;
            }
            setPhotos((current) => {
                const updated = (current ?? []).map((p) => (p.id === photo.id ? { ...p, is_favorite: isFavorite } : p));
                return favoritesOnly ? updated.filter((p) => p.is_favorite) : updated;
            });
        } catch {
            setError('Could not reach the server. Please try again.');
        } finally {
            setPendingIds((ids) => ids.filter((id) => id !== photo.id));
        }
    };

    return (
        <div className="my-auto flex w-full flex-col gap-4">
            {header}
            {error && <Alert severity="error">{error}</Alert>}
            {!photos && !error && <CircularProgress className="self-center" />}
            {photos?.length === 0 && <Typography variant="h5" component="p" className="py-8 text-center">{emptyMessage}</Typography>}
            <CardGrid>
                {photos?.map((photo) => (
                    <PhotoGalleryItem
                        key={photo.id}
                        imageUrl={photo.url}
                        name={photo.name}
                        onMaximize={() => setViewing(photo)}
                        onAddToCart={() => setChoosingSize(photo)}
                        favorite={{
                            active: Boolean(photo.is_favorite),
                            disabled: pendingIds.includes(photo.id),
                            onToggle: () => toggleFavorite(photo),
                        }}
                    />
                ))}
            </CardGrid>
            {viewing && <PhotoViewer photo={viewing} onClose={() => setViewing(null)} />}
            {choosingSize && <SizeDialog photo={choosingSize} onClose={() => setChoosingSize(null)} />}
        </div>
    );
}

/** Grid of photos that can be marked as favorite and added to the cart. */
function PhotoGrid(props: PhotoGridProps) {
    const { user, loading } = useAuth();

    // Favorites depend on who is logged in, so wait for the session to be
    // restored and start over whenever the user changes.
    if (loading) return <CircularProgress className="my-auto" />;
    return <PhotoGridContent key={`${props.endpoint}|${user?.id ?? 'anonymous'}`} {...props} />;
}

export default PhotoGrid;

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import { useAuth } from '../auth/AuthContext';
import SizeDialog from '../cart/SizeDialog';
import CardGrid from './CardGrid';
import PhotoGalleryItem from './PhotoGalleryItem';
import PhotoViewer from './PhotoViewer';
import { Photo, PhotoGridProps } from '../interfaces/Interfaces';

function PhotoGridContent({ endpoint, emptyMessage, favoritesOnly = false, canSetCover = false, header }: PhotoGridProps) {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [photos, setPhotos] = useState<Photo[] | null>(null);
    const [error, setError] = useState('');
    const [choosingSize, setChoosingSize] = useState<Photo | null>(null);
    const [viewing, setViewing] = useState<Photo | null>(null);
    const [pendingIds, setPendingIds] = useState<Photo['id'][]>([]);
    const [savingCover, setSavingCover] = useState(false);

    useEffect(() => {
        let stale = false;
        apiFetch(endpoint)
            .then(async (response) => {
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setPhotos(data);
                else setError(errorMessage(data, i18n.t('photoGrid.loadError')));
            })
            .catch(() => {
                if (!stale) setError(i18n.t('photoGrid.loadError'));
            });
        return () => {
            stale = true;
        };
    }, [endpoint, i18n]);

    const setCover = async (photo: Photo) => {
        if (photo.cover) return; // It only changes by choosing another photo.
        setError('');
        setSavingCover(true);
        try {
            const response = await apiFetch(`/api/photos/${photo.id}/`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cover: true }),
            });
            if (!response.ok) {
                setError(errorMessage(await response.json().catch(() => null), t('photoGrid.coverError')));
                return;
            }
            setPhotos((current) => current && current.map((p) => ({ ...p, cover: p.id === photo.id })));
        } catch {
            setError(t('common.serverError'));
        } finally {
            setSavingCover(false);
        }
    };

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
                setError(errorMessage(await response.json().catch(() => null), t('photoGrid.favoritesError')));
                return;
            }
            setPhotos((current) => {
                const updated = (current ?? []).map((p) => (p.id === photo.id ? { ...p, is_favorite: isFavorite } : p));
                return favoritesOnly ? updated.filter((p) => p.is_favorite) : updated;
            });
        } catch {
            setError(t('common.serverError'));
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
                        author={photo.author}
                        onMaximize={() => setViewing(photo)}
                        onAddToCart={() => setChoosingSize(photo)}
                        cover={canSetCover ? { active: photo.cover, disabled: savingCover, onToggle: () => setCover(photo) } : undefined}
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

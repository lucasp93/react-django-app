import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import Alert from '@mui/material/Alert';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useAlbumOptions } from '../admin/resources';
import { apiFetch, errorMessage } from '../auth/api';
import { FEATURED_SLIDES_BREAKPOINTS, SWIPER_ARROWS_CLASS } from '../constants/app.constant';
import { albumTypeLabel, useSettings } from '../settings/settingsStore';
import { Photo } from '../interfaces/Interfaces';

/** Admin page to choose the photos of the home page carousel, with a tab for each type of session. */
function AdminFeatured() {
    const { t, i18n } = useTranslation();
    const { albums, error: albumError } = useAlbumOptions();
    const [photos, setPhotos] = useState<Photo[] | null>(null);
    const [saving, setSaving] = useState<Photo['id'][]>([]);
    const [error, setError] = useState('');
    const { album_types: types, max_featured_photos: maxFeatured } = useSettings();
    const [event, setEvent] = useState(types[0].value);

    useEffect(() => {
        let stale = false;
        (async () => {
            try {
                const response = await apiFetch('/api/photos/');
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) setPhotos(data);
                else setError(errorMessage(data, i18n.t('adminFeaturedPage.loadError')));
            } catch {
                if (!stale) setError(i18n.t('adminFeaturedPage.loadError'));
            }
        })();
        return () => {
            stale = true;
        };
    }, [i18n]);

    // Saved at once, and undone if the server rejects it.
    const setFeatured = async (photo: Photo, featured: boolean) => {
        const show = (value: boolean) =>
            setPhotos((current) => current && current.map((one) => (one.id === photo.id ? { ...one, featured: value } : one)));
        setError('');
        setSaving((current) => [...current, photo.id]);
        show(featured);
        try {
            const response = await apiFetch(`/api/photos/${photo.id}/`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ featured }),
            });
            if (!response.ok) {
                show(!featured);
                setError(errorMessage(await response.json().catch(() => null), t('adminFeaturedPage.saveError')));
            }
        } catch {
            show(!featured);
            setError(t('common.serverError'));
        } finally {
            setSaving((current) => current.filter((id) => id !== photo.id));
        }
    };

    const selected = photos?.filter((photo) => photo.featured).length ?? 0;
    const photosOf = (albumId: Photo['album']) => (photos ?? []).filter((photo) => String(photo.album) === String(albumId));
    // The albums of a type that have photos.
    const groupsOf = (type: string) =>
        (albums ?? [])
            .filter((album) => album.event === type)
            .map((album) => ({ album, photos: photosOf(album.id) }))
            .filter((group) => group.photos.length > 0);
    const featuredIn = (type: string) => groupsOf(type).flatMap((group) => group.photos).filter((photo) => photo.featured).length;
    const groups = groupsOf(event);
    const message = error || albumError;

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">{t('adminFeaturedPage.title')}</Typography>
            {/* Stays in sight while scrolling through the photos. */}
            {message && <Alert severity="error" className="sticky top-2 z-10">{message}</Alert>}
            {!photos || !albums
                ? !message && <CircularProgress className="self-center" />
                : (
                    <>
                        <Alert severity={selected > maxFeatured ? 'warning' : 'info'}>
                            {t('adminFeaturedPage.summary', { selected, max: maxFeatured })}
                        </Alert>
                        <Paper className="rounded-lg shadow-md bg-gradient-to-b from-white/90 via-neutral-100 to-gray-200/80 border border-neutral-300/70">
                            {/* Scrolls sideways when there are more types than fit. */}
                            <Tabs
                                value={event}
                                onChange={(_, next: string) => setEvent(next)}
                                variant="scrollable"
                                scrollButtons="auto"
                                allowScrollButtonsMobile
                                aria-label={t('adminFeaturedPage.types')}
                                className="border-b border-gray-200"
                            >
                                {types.map(({ value: type }) => (
                                    <Tab
                                        key={type}
                                        value={type}
                                        id={`featured-tab-${type}`}
                                        aria-controls="featured-panel"
                                        label={`${albumTypeLabel(type)} (${featuredIn(type)})`}
                                    />
                                ))}
                            </Tabs>
                            <div role="tabpanel" id="featured-panel" aria-labelledby={`featured-tab-${event}`} className="p-4 sm:p-6">
                                {groups.length === 0 && <Typography className="text-center">{t('adminFeaturedPage.empty')}</Typography>}
                                {groups.map(({ album, photos: own }) => (
                                    <div key={album.id} className="min-w-0 not-first:mt-4">
                                        <Typography variant="subtitle1" component="h2" className="mb-2 wrap-anywhere">
                                            {album.name} · {t('adminFeaturedPage.photoCount', { count: own.length })}
                                        </Typography>
                                        {/* The arrows and dots appear when the photos do not all fit. The padding keeps the shadows whole. */}
                                        <Swiper
                                            modules={[A11y, Navigation, Pagination]}
                                            navigation
                                            //pagination={{ clickable: true }}
                                            breakpoints={FEATURED_SLIDES_BREAKPOINTS}
                                            className={`px-1! pt-1! pb-9! ${SWIPER_ARROWS_CLASS}`}
                                        >
                                            {own.map((photo) => (
                                                <SwiperSlide key={photo.id} className="h-auto!">
                                                    <Card className="h-full rounded-lg bg-white shadow-md">
                                                        <CardMedia component="img" image={photo.url} alt={photo.name} loading="lazy" className="aspect-4/3 bg-gray-200" />
                                                        <CardContent className="px-3 py-2">
                                                            <Typography variant="body2" className="font-medium wrap-anywhere">{photo.name}</Typography>
                                                            <FormControlLabel
                                                                label={t('resources.featured')}
                                                                control={
                                                                    <Checkbox
                                                                        checked={photo.featured}
                                                                        disabled={saving.includes(photo.id)}
                                                                        onChange={(e) => setFeatured(photo, e.target.checked)}
                                                                        slotProps={{ input: { 'aria-label': t('adminFeaturedPage.toggle', { name: photo.name }) } }}
                                                                    />
                                                                }
                                                            />
                                                        </CardContent>
                                                    </Card>
                                                </SwiperSlide>
                                            ))}
                                        </Swiper>
                                    </div>
                                ))}
                            </div>
                        </Paper>
                    </>
                )}
        </div>
    );
}

export default AdminFeatured;

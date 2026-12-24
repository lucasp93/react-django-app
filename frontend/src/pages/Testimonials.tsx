import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import StarIcon from '@mui/icons-material/Star';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Keyboard, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { albumTypeLabel, getSettings } from '../settings/settingsStore';
import { Album, Photo, TestimonialCover, TestimonialReview } from '../interfaces/Interfaces';
import { SWIPER_ARROWS_CLASS, TESTIMONIALS_RATING } from '../constants/app.constant';

/** The cover of an album, or else its first photo. */
function coverOf(album: Album, photos: Photo[]): Photo | undefined {
    const own = photos.filter((photo) => String(photo.album) === String(album.id));
    return own.find((photo) => photo.cover) ?? own[0];
}

/**
 * Up to `count` real photos with their albums: first one album of each event, so that the reviews
 * show different kinds of sessions, then other albums if some event has none. Albums without photos are skipped.
 */
function pickCovers(albums: Album[], photos: Photo[], count: number): TestimonialCover[] {
    const candidates = albums.flatMap((album) => {
        const photo = coverOf(album, photos);
        return photo ? [{ album, photo }] : [];
    });
    const chosen: TestimonialCover[] = [];
    for (const { value: event } of getSettings().album_types) {
        const first = candidates.find((candidate) => candidate.album.event === event);
        if (first) chosen.push(first);
    }
    for (const candidate of candidates) {
        if (!chosen.includes(candidate)) chosen.push(candidate);
    }
    return chosen.slice(0, count);
}

const getJson = (url: string) =>
    fetch(url).then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
    });

function Testimonials() {
    const { t } = useTranslation();
    const [covers, setCovers] = useState<TestimonialCover[]>([]);
    // The reviews are only texts, in src/locale; their photos come from the database.
    const reviews = Object.values(t('testimonialsPage.reviews', { returnObjects: true }) as Record<string, TestimonialReview>);
    const reviewCount = reviews.length;

    useEffect(() => {
        let stale = false;
        Promise.all([getJson('/api/albums/'), getJson('/api/photos/')])
            .then(([albums, photos]) => {
                if (!stale && Array.isArray(albums) && Array.isArray(photos)) setCovers(pickCovers(albums, photos, reviewCount));
            })
            .catch(() => {}); // The reviews still show, on a dark background.
        return () => {
            stale = true;
        };
    }, [reviewCount]);
    return (
        <div className="w-full max-w-5xl">
            <Typography variant="h4" component="h1" align="center" gutterBottom>{t('testimonialsPage.title')}</Typography>
            {/* The same arrows as the home page carousel, and white dots, which show on any photo. */}
            <Swiper
                modules={[Navigation, Pagination, Keyboard]}
                navigation
                pagination={{ clickable: true }}
                keyboard
                loop
                className={`overflow-hidden rounded-lg bg-neutral-800 shadow-md ${SWIPER_ARROWS_CLASS} [--swiper-pagination-bullet-inactive-color:white] [--swiper-pagination-bullet-inactive-opacity:0.6] [--swiper-pagination-color:white]`}
            >
                {reviews.map(({ client, text }, index) => {
                    // A review without a photo, when there are fewer albums with photos than reviews, shows on dark grey.
                    const cover = covers[index];
                    return (
                        <SwiperSlide key={client}>
                            {/* The padding leaves room for the arrows and the dots. */}
                            <figure className="relative flex min-h-96 items-center justify-center px-16 pt-10 pb-14 text-center text-white sm:min-h-112 sm:px-24">
                                {cover && (
                                    <img src={cover.photo.url} alt={t('testimonialsPage.photoAlt', { client })} className="absolute inset-0 size-full object-cover" />
                                )}
                                {/* Darkens the photo so that the white text reads well on it. */}
                                <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/80 via-black/55 to-black/35" />
                                <div className="relative max-w-2xl">
                                    <FormatQuoteIcon className="mb-2 text-5xl text-white/90" />
                                    <Typography component="blockquote" className="mb-4 text-base leading-relaxed sm:text-lg">
                                        {text}
                                    </Typography>
                                    <Typography component="figcaption" variant="body2" className="text-white/80">
                                        <span className="font-medium text-white">{client}</span>
                                        {/* The kind of session of the album the photo is from. */}
                                        {cover && <> · {albumTypeLabel(cover.album.event)}</>}
                                    </Typography>
                                </div>
                            </figure>
                        </SwiperSlide>
                    );
                })}
            </Swiper>
            {/* Highlighted on dark grey, below the reviews it summarizes. */}
            <Paper className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-neutral-600 px-4 py-5 text-center text-white shadow-md">
                <StarIcon className="text-4xl text-amber-400" />
                <Typography variant="h5" component="span" className="font-medium">{TESTIMONIALS_RATING}</Typography>
                <Typography className="text-white/85">{t('testimonialsPage.averageRating')}</Typography>
            </Paper>
        </div>
    );
}

export default Testimonials;

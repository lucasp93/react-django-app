import { useEffect, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/navigation';
import { A11y, Navigation, Mousewheel, Keyboard } from 'swiper/modules';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import PhotoGalleryItem from '../components/PhotoGalleryItem';
import { Photo } from '../interfaces/Interfaces';

const MAX_PHOTOS = 10;

/** Carousel with the latest featured photos, each linking to its album. */
function PhotoGallery() {
    const [photos, setPhotos] = useState<Photo[] | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let stale = false;
        fetch('/api/photos/?featured=True')
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: Photo[]) => {
                // The API returns the oldest first.
                if (!stale) setPhotos(data.slice(-MAX_PHOTOS).reverse());
            })
            .catch(() => {
                if (!stale) setError('Could not load the photos.');
            });
        return () => {
            stale = true;
        };
    }, []);

    if (error) return <Alert severity="error" className="my-auto">{error}</Alert>;
    if (!photos) return <CircularProgress className="my-auto" />;
    if (photos.length === 0) return <Typography variant="h5" component="p" className="my-auto text-center">No featured photos yet</Typography>;

    return (
        <div className="my-auto w-full">
            <Swiper 
                cssMode={false}
                navigation={true}
                grabCursor={true}
                simulateTouch={true}
                mousewheel={true}
                keyboard={true}
                centerInsufficientSlides={true}
                modules={[A11y, Navigation, Mousewheel, Keyboard]}
                // Responsive breakpoints
                breakpoints={{
                    0: { slidesPerView: 1, spaceBetween: 16 },
                    600: { slidesPerView: 2, spaceBetween: 24 },
                    900: { slidesPerView: 3, spaceBetween: 24 },
                    1200: { slidesPerView: 4, spaceBetween: 24 },
                    1920: { slidesPerView: 5, spaceBetween: 24 },
                }}
                className="rounded-lg [--swiper-navigation-color:white] [&_.swiper-navigation-icon]:drop-shadow-[0_0_3px_black]"
            >
                { photos.map((photo) => (
                    <SwiperSlide key={photo.id}>
                        {/* Reuse existing GalleryItem component */}
                        <PhotoGalleryItem imageUrl={photo.url} name={photo.name} albumPath={`/albums/${photo.album}`} portrait />
                    </SwiperSlide>
                ))}
            </Swiper>
        </div>
    );
}

export default PhotoGallery;

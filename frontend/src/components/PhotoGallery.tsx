import { Container } from '@mui/material';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { Navigation, Pagination, Mousewheel, Keyboard } from 'swiper/modules';
import PhotoGalleryItem from '../components/PhotoGalleryItem';

function PhotoGallery() {
    const photos = [
        { id: 1, url: 'https://picsum.photos/id/237/1200/800.jpg', name: 'Abstract Art' },
        { id: 2, url: 'https://picsum.photos/id/210/1200/800.jpg', name: 'Future Tech' },
        { id: 3, url: 'https://picsum.photos/id/220/1200/800.jpg?grayscale', name: 'Deep Forest' },
        { id: 4, url: 'https://picsum.photos/id/229/1200/800.jpg', name: 'Deep Forest' },
        { id: 5, url: 'https://picsum.photos/id/231/1200/800.jpg', name: 'Deep Forest' },
        { id: 6, url: 'https://picsum.photos/id/239/1200/800.jpg', name: 'Deep Forest' },
        { id: 7, url: 'https://picsum.photos/id/238/1200/800.jpg', name: 'Deep Forest' },
        // ... add more
    ];

    return (
        <Container maxWidth="xl" sx={{ py: 8 }}>
            <Swiper 
                cssMode={false}
                navigation={true}
                grabCursor={true}
                simulateTouch={true}
                mousewheel={true}
                keyboard={true}
                modules={[Navigation, Mousewheel, Keyboard]}
                // Responsive breakpoints
                breakpoints={{
                    0: { slidesPerView: 1, spaceBetween: 10 },
                    600: { slidesPerView: 2, spaceBetween: 20 },
                    900: { slidesPerView: 3, spaceBetween: 30 },
                    1200: { slidesPerView: 4, spaceBetween: 40 },
                    1366: { slidesPerView: 4, spaceBetween: 40 },
                    1920: { slidesPerView: 5, spaceBetween: 50 },
                }}
                style={{ width: '100%', height: 'auto' }}
            >
                { photos.map((photo) => (
                    <SwiperSlide key={photo.id}>
                        {/* Reuse existing GalleryItem component */}
                        <PhotoGalleryItem imageUrl={photo.url} name={photo.name} />
                    </SwiperSlide>
                ))}
            </Swiper>
        </Container>
    );
}

export default PhotoGallery;
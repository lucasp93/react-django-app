import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/navigation';
import { Navigation, Mousewheel, Keyboard } from 'swiper/modules';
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
        <div className="w-full">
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
                        <PhotoGalleryItem imageUrl={photo.url} name={photo.name} portrait />
                    </SwiperSlide>
                ))}
            </Swiper>
        </div>
    );
}

export default PhotoGallery;
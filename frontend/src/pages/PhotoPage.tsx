import { useEffect, useState } from 'react';
import PhotosTable from '../components/PhotosTable';
import { Photo } from '../interfaces/Interfaces';

function PhotoPage (){
    const [photos, setPhotos] = useState<Photo[]>([]);

    const fetchPhotos = () => {
        fetch('/api/photos/')
            .then((res) => res.json())
            .then((data) => setPhotos(data))
    };

    // Fetch users from Python on load
    useEffect(fetchPhotos, []);

    return (
        <PhotosTable photos={photos} onPhotoDeleted={fetchPhotos} onPhotoAdded={fetchPhotos} />
    )
}

export default PhotoPage;
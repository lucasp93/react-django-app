import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import CircularProgress from '@mui/material/CircularProgress';
import ResourceForm from '../admin/ResourceForm';
import { photoFields, useAlbumOptions } from '../admin/resources';

function PhotoCreate() {
    const navigate = useNavigate();
    const { album_id } = useParams<{ album_id: string }>();
    const { albums, options, error: loadError } = useAlbumOptions();
    const [error, setError] = useState('');
    const goBack = () => navigate(`/albums/${album_id}`);

    // The form reads its initial values once, so the album has to be known first.
    if (!albums && !loadError) return <CircularProgress />;

    const album = albums?.find((candidate) => String(candidate.id) === album_id);
    const albumError = albums && !album ? 'This album does not exist.' : loadError;

    return (
        <div className="w-full max-w-3xl">
            <ResourceForm
                title="New photo"
                endpoint="/api/photos/"
                fields={photoFields(options)}
                initialValues={{ album: album_id ?? '', author: album?.author ?? '' }}
                lockedFields={['album']}
                error={error || albumError}
                onError={setError}
                onSaved={goBack}
                onCancel={goBack}
            />
        </div>
    );
}

export default PhotoCreate;

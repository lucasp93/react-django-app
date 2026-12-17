import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import CircularProgress from '@mui/material/CircularProgress';
import ResourceForm from '../admin/ResourceForm';
import { photoFields, useAlbumOptions } from '../admin/resources';
import { SINGLE_COLUMN_FORM_GRID } from '../constants/app.constant';

function PhotoCreate() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { album_id } = useParams<{ album_id: string }>();
    const { albums, options, error: loadError } = useAlbumOptions();
    const [error, setError] = useState('');
    const goBack = () => navigate(`/albums/${album_id}`);

    // The form reads its initial values once, so the album has to be known first.
    if (!albums && !loadError) return <CircularProgress />;

    const album = albums?.find((candidate) => String(candidate.id) === album_id);
    const albumError = albums && !album ? t('photoCreatePage.albumNotFound') : loadError;

    return (
        <div className="w-full max-w-3xl">
            <ResourceForm
                title={t('photoCreatePage.title')}
                endpoint="/api/photos/"
                fields={photoFields(t, options)}
                initialValues={{ album: album_id ?? '', author: album?.author ?? '' }}
                lockedFields={['album']}
                error={error || albumError}
                onError={setError}
                onSaved={goBack}
                onCancel={goBack}
                gridClassName={SINGLE_COLUMN_FORM_GRID}
                centeredActions
            />
        </div>
    );
}

export default PhotoCreate;

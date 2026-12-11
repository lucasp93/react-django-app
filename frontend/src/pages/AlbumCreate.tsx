import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ResourceForm from '../admin/ResourceForm';
import { ALBUM_FIELDS } from '../admin/resources';

function AlbumCreate() {
    const navigate = useNavigate();
    const { state } = useLocation();
    const [error, setError] = useState('');
    const returnTo: string = state?.from ?? '/albums';
    const goBack = () => navigate(returnTo);

    return (
        <div className="w-full max-w-3xl">
            <ResourceForm
                title="New album"
                endpoint="/api/albums/"
                fields={ALBUM_FIELDS}
                initialValues={{ event: state?.event ?? '' }}
                error={error}
                onError={setError}
                onSaved={goBack}
                onCancel={goBack}
            />
        </div>
    );
}

export default AlbumCreate;

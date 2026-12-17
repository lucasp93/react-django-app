import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import ResourceForm from '../admin/ResourceForm';
import { albumFields } from '../admin/resources';
import { SINGLE_COLUMN_FORM_GRID } from '../constants/app.constant';

function AlbumCreate() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { state } = useLocation();
    const [error, setError] = useState('');
    const returnTo: string = state?.from ?? '/albums';
    const goBack = () => navigate(returnTo);

    return (
        <div className="w-full max-w-3xl">
            <ResourceForm
                title={t('albumCreatePage.title')}
                endpoint="/api/albums/"
                fields={albumFields(t)}
                initialValues={{ event: state?.event ?? '' }}
                error={error}
                onError={setError}
                onSaved={goBack}
                onCancel={goBack}
                gridClassName={SINGLE_COLUMN_FORM_GRID}
                centeredActions
            />
        </div>
    );
}

export default AlbumCreate;

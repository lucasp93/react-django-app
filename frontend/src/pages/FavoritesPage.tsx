import { useTranslation } from 'react-i18next';
import Typography from '@mui/material/Typography';
import PhotoGrid from '../components/PhotoGrid';

function FavoritesPage() {
    const { t } = useTranslation();
    return (
        <PhotoGrid
            endpoint="/api/photos/favorites/"
            emptyMessage={t('favoritesPage.empty')}
            favoritesOnly
            header={<Typography variant="h4" component="h1" className="text-center">{t('favoritesPage.title')}</Typography>}
        />
    );
}

export default FavoritesPage;

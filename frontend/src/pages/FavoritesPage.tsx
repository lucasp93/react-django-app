import Typography from '@mui/material/Typography';
import PhotoGrid from '../components/PhotoGrid';

function FavoritesPage() {
    return (
        <PhotoGrid
            endpoint="/api/photos/favorites/"
            emptyMessage="You have no favorite photos yet"
            favoritesOnly
            header={<Typography variant="h4" component="h1" className="text-center">Favorites</Typography>}
        />
    );
}

export default FavoritesPage;

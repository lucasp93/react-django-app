import { Link, useParams } from 'react-router-dom';
import { Button } from "@mui/material";
import AddIcon from '@mui/icons-material/Add';
import { useAuth } from '../auth/AuthContext';
import PhotoGrid from '../components/PhotoGrid';

function AlbumPhotosPage() {
    const { album_id } = useParams<{ album_id: string }>();
    const { isAdmin } = useAuth();

    return (
        <PhotoGrid
            endpoint={`/api/photos/?album_id=${album_id}`}
            emptyMessage="No photos found"
            header={isAdmin && (
                <div className="flex justify-end">
                    <Button
                        component={Link}
                        to={`/albums/${album_id}/photos/new`}
                        variant="contained"
                        startIcon={<AddIcon />}
                    >
                        Add photo
                    </Button>
                </div>
            )}
        />
    );
}

export default AlbumPhotosPage;

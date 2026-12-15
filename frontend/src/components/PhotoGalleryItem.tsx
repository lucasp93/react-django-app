import { Link } from 'react-router-dom';
import { IconButton } from '@mui/material';
// import InstagramIcon from '@mui/icons-material/Instagram';
// import TwitterIcon from '@mui/icons-material/Twitter';
// import LinkedInIcon from '@mui/icons-material/LinkedIn';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBagOutlined';

// Covers the whole photo, below the buttons in the corner.
const COVER_CLASS = 'absolute inset-0 size-full rounded-lg -outline-offset-4 outline-white focus-visible:outline-3';

interface GalleryItemProps {
    imageUrl: string;
    name: string;
    /** Tall photo instead of a wide one. */
    portrait?: boolean;
    /** Makes the photo a link to its album. */
    albumPath?: string;
    /** Called when the photo is clicked, to show it larger. */
    onMaximize?: () => void;
    /** Shows a heart button instead of the social media icons. */
    favorite?: {
        active: boolean;
        disabled: boolean;
        onToggle: () => void;
    };
    /** Shows a bag button to order the photo. */
    onAddToCart?: () => void;
}

function PhotoGalleryItem({ imageUrl, name, portrait = false, albumPath, onMaximize, favorite, onAddToCart }: GalleryItemProps) {
    return (
        <div className={`group relative w-full overflow-hidden rounded-lg bg-gray-300 shadow-md ${portrait ? 'aspect-3/4' : 'aspect-4/3'}`}>
            <img
                src={imageUrl}
                alt={name}
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />

            {/* Shown on hover, and always on touch screens, which have no hover */}
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 bg-linear-to-t from-black/80 to-transparent p-4 pt-10 text-white opacity-0 transition-opacity group-hover:opacity-100 group-has-focus-visible:opacity-100 pointer-coarse:opacity-100">
                {/* {!favorite && (
                    <div className="flex gap-2">
                        <IconButton size="small" className="text-white"><InstagramIcon fontSize="small" /></IconButton>
                        <IconButton size="small" className="text-white"><TwitterIcon fontSize="small" /></IconButton>
                        <IconButton size="small" className="text-white"><LinkedInIcon fontSize="small" /></IconButton>
                    </div>
                )} */}
                <span className="max-w-full truncate text-xs">{name}</span>
            </div>

            {/* Not draggable, so that the mouse drags the carousel and not the link */}
            {albumPath && <Link to={albumPath} draggable={false} aria-label={`View the album of ${name}`} className={COVER_CLASS} />}
            {onMaximize && <button type="button" onClick={onMaximize} aria-label={`Maximize ${name}`} className={`${COVER_CLASS} cursor-zoom-in`} />}

            <div className="absolute top-2 right-2 flex gap-2">
                {onAddToCart && (
                    <IconButton aria-label={`Add ${name} to cart`} onClick={onAddToCart} className="bg-black/45 text-white hover:bg-black/65">
                        <ShoppingBagIcon />
                    </IconButton>
                )}
                {favorite && (
                    <IconButton
                        aria-label={`Favorite ${name}`}
                        aria-pressed={favorite.active}
                        disabled={favorite.disabled}
                        onClick={favorite.onToggle}
                        className={`bg-black/45 hover:bg-black/65 ${favorite.active ? 'text-rose-400' : 'text-white'}`}
                    >
                        {favorite.active ? <FavoriteIcon /> : <FavoriteBorderIcon />}
                    </IconButton>
                )}
            </div>
        </div>
    );
};

export default PhotoGalleryItem;

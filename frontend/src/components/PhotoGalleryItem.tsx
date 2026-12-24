import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@mui/material';
// import InstagramIcon from '@mui/icons-material/Instagram';
// import TwitterIcon from '@mui/icons-material/Twitter';
// import LinkedInIcon from '@mui/icons-material/LinkedIn';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ShoppingBagIcon from '@mui/icons-material/ShoppingBagOutlined';
import StarIcon from '@mui/icons-material/Star';
import StarOutlinedIcon from '@mui/icons-material/StarOutlined';
import { PhotoGalleryItemProps } from '../interfaces/Interfaces';
import { PHOTO_COVER_CLASS } from '../constants/app.constant';

function PhotoGalleryItem({
    imageUrl, name, portrait = false, albumPath, onMaximize, favorite, onAddToCart, cover, author,
}: PhotoGalleryItemProps) {
    const { t } = useTranslation();
    return (
        <div className={`group relative w-full overflow-hidden rounded-lg bg-gray-300 shadow-md transition-shadow hover:shadow-xl ${portrait ? 'aspect-3/4' : 'aspect-4/3'}`}>
            <img
                src={imageUrl}
                alt={name}
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />

            {/* Always visible, centered at the bottom, on a shade that keeps the white text readable on any photo. */}
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-linear-to-t from-black/80 via-black/40 to-transparent px-4 pt-12 pb-3 text-center text-white">
                {/* {!favorite && (
                    <div className="flex gap-2">
                        <IconButton size="small" className="text-white"><InstagramIcon fontSize="small" /></IconButton>
                        <IconButton size="small" className="text-white"><TwitterIcon fontSize="small" /></IconButton>
                        <IconButton size="small" className="text-white"><LinkedInIcon fontSize="small" /></IconButton>
                    </div>
                )} */}
                <span className="max-w-full truncate text-sm font-medium">{name}</span>
                {author && <span className="max-w-full truncate text-xs text-white/80">{author}</span>}
            </div>

            {/* Not draggable, so that the mouse drags the carousel and not the link */}
            {albumPath && <Link to={albumPath} draggable={false} aria-label={t('photoGalleryItem.viewAlbum', { name })} className={PHOTO_COVER_CLASS} />}
            {onMaximize && <button type="button" onClick={onMaximize} aria-label={t('photoGalleryItem.maximize', { name })} className={`${PHOTO_COVER_CLASS} cursor-zoom-in`} />}

            <div className="absolute top-2 right-2 flex gap-2">
                {cover && (
                    <IconButton
                        aria-label={t('photoGalleryItem.cover', { name })}
                        title={t(cover.active ? 'photoGalleryItem.isCover' : 'photoGalleryItem.setCover')}
                        aria-pressed={cover.active}
                        disabled={cover.disabled}
                        onClick={cover.onToggle}
                        className={`bg-black/45 hover:bg-black/65 ${cover.active ? 'text-amber-400' : 'text-white'}`}
                    >
                        {cover.active ? <StarIcon /> : <StarOutlinedIcon />}
                    </IconButton>
                )}
                {onAddToCart && (
                    <IconButton aria-label={t('photoGalleryItem.addToCart', { name })} onClick={onAddToCart} className="bg-black/45 text-white hover:bg-black/65">
                        <ShoppingBagIcon />
                    </IconButton>
                )}
                {favorite && (
                    <IconButton
                        aria-label={t('photoGalleryItem.favorite', { name })}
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

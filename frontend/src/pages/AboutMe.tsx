import { useTranslation } from 'react-i18next';
import Typography from '@mui/material/Typography';
import { useSettings } from '../settings/settingsStore';

function AboutMe() {
    const { t } = useTranslation();
    const { about_me_photo_url: photoUrl } = useSettings();
    // The story is one text in src/locale, with a blank line between paragraphs.
    const paragraphs = t('aboutMePage.content').split('\n\n');
    return (
        <div className="my-auto grid w-full max-w-6xl gap-6 md:grid-cols-2 md:gap-10 lg:gap-16">
            {/* On wide screens the photo fills the height of the text next to it. */}
            <div className="relative aspect-3/2 overflow-hidden rounded-lg bg-gray-300 shadow-md md:aspect-auto md:min-h-96">
                <img src={photoUrl} alt={t('aboutMePage.photoAlt')} className="absolute inset-0 size-full object-cover" />
            </div>
            <div className="flex flex-col justify-center gap-4">
                <Typography variant="h4" component="h1">{t('aboutMePage.title')}</Typography>
                {paragraphs.map((text) => (
                    <Typography key={text} className="text-gray-700">{text}</Typography>
                ))}
            </div>
        </div>
    );
}

export default AboutMe;

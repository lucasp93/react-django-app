import { useTranslation } from 'react-i18next';
import { IconButton, Typography } from "@mui/material";
import InstagramIcon from '@mui/icons-material/Instagram';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import { useSettings } from '../settings/settingsStore';
import { AppFooterProps } from '../interfaces/Interfaces';

function AppFooter({ name }: AppFooterProps) {
    const { t } = useTranslation();
    const currentYear = new Date().getFullYear();

    const settings = useSettings();
    // Set by admins, and listed by the chatbot too. An empty one is left out.
    const networks = [
        { name: 'Instagram', url: settings.instagram_url, Icon: InstagramIcon },
        { name: 'Twitter', url: settings.twitter_url, Icon: TwitterIcon },
        { name: 'LinkedIn', url: settings.linkedin_url, Icon: LinkedInIcon },
    ].filter(({ url }) => url);

    return (
        <footer className="mt-auto bg-white px-4 py-4 text-center shadow-md">
            <div className="mb-1 flex justify-center gap-2">
                {networks.map(({ name: network, url, Icon }) => (
                    <IconButton key={network} color="inherit" href={url} target="_blank" rel="noopener noreferrer" aria-label={network}><Icon /></IconButton>
                ))}
            </div>
            <Typography variant="body2" className="text-gray-600">
                {t('appFooter.rights', { year: currentYear, name })}
            </Typography>
        </footer>
    );
}

export default AppFooter;
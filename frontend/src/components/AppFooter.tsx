import { IconButton, Typography } from "@mui/material";
import InstagramIcon from '@mui/icons-material/Instagram';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';

interface AppFooterProps {
    name: string;
}

function AppFooter({ name }: AppFooterProps) {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="mt-auto bg-white px-4 py-4 text-center shadow-md">
            <div className="mb-1 flex justify-center gap-2">
                <IconButton color="inherit" href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><InstagramIcon /></IconButton>
                <IconButton color="inherit" href="https://www.twitter.com" target="_blank" rel="noopener noreferrer" aria-label="Twitter"><TwitterIcon /></IconButton>
                <IconButton color="inherit" href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><LinkedInIcon /></IconButton>
            </div>
            <Typography variant="body2" className="text-gray-600">
                ©{currentYear} {name} | All Rights Reserved
            </Typography>
        </footer>
    );
}

export default AppFooter;
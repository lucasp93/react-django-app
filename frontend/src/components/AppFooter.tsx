import { Box, Stack, IconButton, Typography } from "@mui/material";
import InstagramIcon from '@mui/icons-material/Instagram';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';

interface AppFooterProps {
    name: string;
}

function AppFooter({ name }: AppFooterProps) {
    return (
    <Box
        component="footer"
        sx={{
            py: 4,
            px: 2,
            mt: 'auto',
            backgroundColor: (theme) => theme.palette.grey[100],
            textAlign: 'center'
        }}
    >
        <Stack direction="row" spacing={2} sx={{ mb: 2, justifyContent: 'center' }}>
            <IconButton color="inherit" href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><InstagramIcon /></IconButton>
            <IconButton color="inherit" href="https://www.twitter.com" target="_blank" rel="noopener noreferrer" aria-label="Twitter"><TwitterIcon /></IconButton>
            <IconButton color="inherit" href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><LinkedInIcon /></IconButton>
        </Stack>
        <Typography variant="body2" color="text.secondary">
            ©2026 {name} | All Rights Reserved
        </Typography>
    </Box>
    );
}

export default AppFooter;
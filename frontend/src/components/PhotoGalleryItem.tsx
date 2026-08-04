import { useState } from 'react';
import { Box, IconButton, Typography, Fade, Stack } from '@mui/material';
import InstagramIcon from '@mui/icons-material/Instagram';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';

interface GalleryItemProps {
    imageUrl: string;
    name: string;
}

function PhotoGalleryItem({ imageUrl, name } : GalleryItemProps) {
    const [hover, setHover] = useState(false);

    return (
        <Box
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            sx={{
                position: 'relative',
                width: '100%',
                maxWidth: '450px',
                height: '100%',
                pt: '30%', // 1:1 Aspect Ratio
                borderRadius: 2,
                overflow: 'hidden',
                cursor: 'pointer',
                boxShadow: 3,
            }}
        >
            {/* Background Image */}
            <Box
                component="img"
                src={imageUrl}
                alt={name}
                sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transition: 'transform 0.3s ease-in-out',
                    transform: hover ? 'scale(1.05)' : 'scale(1)',
                }}
            />

            {/* Hover Overlay Toolbar */}
            <Fade in={hover}>
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: 0,
                        width: '100%',
                        height: '40%', // Cover only the bottom portion
                        background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        p: 2,
                        color: 'white',
                    }}
                >
                    <Stack direction="row" spacing={1} sx={{ mb: 1, justifyContent: 'center' }}>
                        <IconButton size="small" sx={{ color: 'white' }}><InstagramIcon fontSize="small" /></IconButton>
                        <IconButton size="small" sx={{ color: 'white' }}><TwitterIcon fontSize="small" /></IconButton>
                        <IconButton size="small" sx={{ color: 'white' }}><LinkedInIcon fontSize="small" /></IconButton>
                    </Stack>

                    <Typography variant="caption" align="center" sx={{ opacity: 0.9 }}>
                        ©2026 {name}
                    </Typography>
                </Box>
            </Fade>
        </Box>
    );
};

export default PhotoGalleryItem;
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Box from '@mui/material/Box';
import Fade from '@mui/material/Fade';
import IconButton from '@mui/material/IconButton';
import Slide from '@mui/material/Slide';
import CloseIcon from '@mui/icons-material/Close';
import { apiFetch } from '../auth/api';
import { ANNOUNCEMENT_DISMISSED_KEY, ANNOUNCEMENT_INTERVAL_MS, ANNOUNCEMENT_TRANSITION_MS, ANNOUNCEMENT_URL } from '../constants/app.constant';
import AnnouncementText from './AnnouncementText';
import { announcementText } from './announcements';
import { Announcement } from '../interfaces/Interfaces';

/** Storage can be blocked: then the bar simply comes back on every visit. */
function wasDismissed() {
    try {
        return sessionStorage.getItem(ANNOUNCEMENT_DISMISSED_KEY) === 'true';
    } catch {
        return false;
    }
}

/**
 * Announcements of discounts, information and partnerships, shown one at a time at the top of the page.
 * Each one leaves and the next comes in. Admins write them, each with its Spanish translation.
 */
function AnnouncementBar() {
    const { t, i18n } = useTranslation();
    const [dismissed, setDismissed] = useState(wasDismissed);
    const [index, setIndex] = useState(0);
    const [visible, setVisible] = useState(true);
    const [paused, setPaused] = useState(false);
    // The slide travels inside this box, instead of the whole window.
    const [box, setBox] = useState<HTMLElement | null>(null);

    const [announcements, setAnnouncements] = useState<Announcement[]>([]);

    useEffect(() => {
        if (dismissed) return;
        let stale = false;
        (async () => {
            try {
                const response = await apiFetch(`${ANNOUNCEMENT_URL}?enabled=true`);
                const data = response.ok ? await response.json() : null;
                if (!stale && data?.length) setAnnouncements(data);
            } catch {
                // The page works without the bar.
            }
        })();
        return () => {
            stale = true;
        };
    }, [dismissed]);

    const texts = announcements.map((announcement) => announcementText(announcement, i18n.resolvedLanguage));
    const count = texts.length;

    // Hides the current one; when it is gone, onExited moves on to the next.
    useEffect(() => {
        if (count < 2 || paused || dismissed || !visible) return;
        const timer = window.setTimeout(() => setVisible(false), ANNOUNCEMENT_INTERVAL_MS);
        return () => window.clearTimeout(timer);
    }, [count, paused, dismissed, visible, index]);

    if (dismissed || count === 0) return null;

    const dismiss = () => {
        setDismissed(true);
        try {
            sessionStorage.setItem(ANNOUNCEMENT_DISMISSED_KEY, 'true');
        } catch {
            // Closed until the page is reloaded.
        }
    };

    return (
        <Box
            component="section"
            aria-label={t('announcementBar.label')}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="flex items-center gap-2 px-3 py-1.5 sm:px-6"
            sx={{ bgcolor: 'primary.dark', color: 'primary.contrastText' }}
        >
            {/* Keeps the room of the close button, so that the text is centered. */}
            <span className="size-8 shrink-0" aria-hidden="true" />
            <div ref={setBox} className="min-h-10 grow overflow-hidden text-center text-sm">
                <Slide
                    in={visible}
                    direction="up"
                    container={box}
                    timeout={ANNOUNCEMENT_TRANSITION_MS}
                    mountOnEnter
                    unmountOnExit
                    onExited={() => {
                        setIndex((current) => (current + 1) % count);
                        setVisible(true);
                    }}
                >
                    <div className="flex min-h-10 items-center justify-center">
                        <Fade in={visible} timeout={ANNOUNCEMENT_TRANSITION_MS} appear>
                            <div>
                                <AnnouncementText>{texts[index % count]}</AnnouncementText>
                            </div>
                        </Fade>
                    </div>
                </Slide>
            </div>
            <IconButton size="small" color="inherit" aria-label={t('announcementBar.close')} onClick={dismiss}>
                <CloseIcon fontSize="small" />
            </IconButton>
        </Box>
    );
}

export default AnnouncementBar;

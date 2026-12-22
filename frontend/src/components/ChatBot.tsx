import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { alpha } from '@mui/material/styles';
import Chip from '@mui/material/Chip';
import Box from '@mui/material/Box';
import Fab from '@mui/material/Fab';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import SendIcon from '@mui/icons-material/Send';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import WavingHandIcon from '@mui/icons-material/WavingHand';
import { CHAT_MAX_MESSAGE_LENGTH, CHAT_MAX_MESSAGES } from '../constants/app.constant';
import type { ChatMessage } from '../interfaces/Interfaces';
import { greetingKey } from './chatGreeting';
import { answerSuggestion, CHAT_SUGGESTIONS, type ChatSuggestion } from './chatSuggestions';
import ChatMessageContent from './ChatMessageContent';

type Entry = ChatMessage & { failed?: boolean };

/** The assistant of the site: a round button at the bottom right that opens a chat. */
function ChatBot() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [entries, setEntries] = useState<Entry[]>([]);
    const [draft, setDraft] = useState('');
    const [waiting, setWaiting] = useState(false);
    const [hour] = useState(() => new Date().getHours());
    const endRef = useRef<HTMLDivElement>(null);
    const abort = useRef<AbortController | null>(null);

    useEffect(() => () => abort.current?.abort(), []);

    useEffect(() => {
        endRef.current?.scrollIntoView?.({ block: 'end' });
    }, [entries, waiting, open]);

    const send = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const content = draft.trim();
        if (!content || waiting) return;
        const next: Entry[] = [...entries, { role: 'user', content }];
        setEntries(next);
        setDraft('');
        setWaiting(true);
        abort.current = new AbortController();
        try {
            // Failed turns are not part of the conversation.
            const messages = next.filter((entry) => !entry.failed).slice(-CHAT_MAX_MESSAGES).map(({ role, content }) => ({ role, content }));
            const response = await fetch('/api/chat/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages }),
                signal: abort.current.signal,
            });
            const data = response.ok ? await response.json().catch(() => null) : null;
            const reply = typeof data?.reply === 'string' ? data.reply : null;
            setEntries([...next, reply ? { role: 'assistant', content: reply } : { role: 'assistant', content: t('chatBot.error'), failed: true }]);
        } catch (error) {
            if ((error as Error).name === 'AbortError') return;
            setEntries([...next, { role: 'assistant', content: t('chatBot.error'), failed: true }]);
        } finally {
            setWaiting(false);
        }
    };

    const suggest = async (suggestion: ChatSuggestion) => {
        if (waiting) return;
        const question: Entry = { role: 'user', content: t(`chatBot.suggestions.${suggestion}`) };
        setEntries([question]);
        setWaiting(true);
        const answer = await answerSuggestion(suggestion, t);
        setEntries([question, { role: 'assistant', content: answer }]);
        setWaiting(false);
    };

    return (
        <>
            {open && (
                <Paper
                    elevation={8}
                    role="dialog"
                    aria-label={t('chatBot.title')}
                    className="fixed right-4 bottom-32 z-50 flex h-[32rem] max-h-[calc(100vh-9rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-lg sm:right-6 sm:bottom-24 sm:max-h-[calc(100vh-8rem)]"
                >
                    <Box className="flex items-center gap-2 px-3 py-2" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}>
                        <SmartToyIcon />
                        <Typography variant="subtitle1" component="h2" className="grow">{t('chatBot.title')}</Typography>
                    </Box>

                    <div className="flex grow flex-col gap-2 overflow-y-auto bg-gray-50 p-3" aria-live="polite">
                        <div className="max-w-[85%] self-start rounded-lg bg-white px-3 py-2 text-sm shadow-sm">
                            <p className="flex items-center gap-1">
                                {t(greetingKey(hour))}
                                <WavingHandIcon fontSize="small" className="text-amber-500" />
                            </p>
                            <p>{t('chatBot.help')}</p>
                        </div>
                        {entries.length === 0 && (
                            <div className="flex flex-wrap gap-2" role="group" aria-label={t('chatBot.suggestionsLabel')}>
                                {CHAT_SUGGESTIONS.map((suggestion) => (
                                    <Chip
                                        key={suggestion}
                                        label={t(`chatBot.suggestions.${suggestion}`)}
                                        color="primary"
                                        variant="outlined"
                                        clickable
                                        onClick={() => suggest(suggestion)}
                                    />
                                ))}
                            </div>
                        )}
                        {entries.map((entry, index) => (
                            <div
                                key={index}
                                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm shadow-sm ${
                                    entry.role === 'user' ? 'self-end bg-blue-600 text-white' : 'self-start bg-white'
                                } ${entry.failed ? 'text-red-700' : ''}`}
                            >
                                {entry.role === 'user' ? <span className="whitespace-pre-wrap wrap-anywhere">{entry.content}</span> : <ChatMessageContent text={entry.content} />}
                            </div>
                        ))}
                        {waiting && <Typography variant="caption" className="self-start text-gray-500">{t('chatBot.thinking')}</Typography>}
                        <div ref={endRef} />
                    </div>

                    <form onSubmit={send} className="flex items-center gap-2 border-t border-gray-200 bg-white p-2">
                        <TextField
                            size="small"
                            fullWidth
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            placeholder={t('chatBot.placeholder')}
                            slotProps={{ htmlInput: { 'aria-label': t('chatBot.placeholder'), maxLength: CHAT_MAX_MESSAGE_LENGTH } }}
                        />
                        <IconButton
                            type="submit"
                            aria-label={t('chatBot.send')} disabled={waiting || !draft.trim()}
                            sx={{
                                bgcolor: 'primary.main',
                                color: 'primary.contrastText',
                                '&:hover': { bgcolor: 'primary.light' },
                                // A pale blue while there is nothing to send.
                                '&.Mui-disabled': { bgcolor: (theme) => alpha(theme.palette.primary.main, 0.35), color: 'primary.contrastText' },
                            }}
                        >
                            <SendIcon fontSize="small" />
                        </IconButton>
                    </form>
                </Paper>
            )}
            {/* Primary is the color of the navigation bar. */}
            <Fab
                color="primary"
                aria-label={open ? t('chatBot.close') : t('chatBot.open')}
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
                className="fixed right-4 bottom-15 z-50 sm:right-6 sm:bottom-6"
            >
                {open ? <CloseIcon /> : <SmartToyIcon />}
            </Fab>
        </>
    );
}

export default ChatBot;

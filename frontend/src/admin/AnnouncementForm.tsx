import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import AnnouncementText from '../components/AnnouncementText';
import { announcementText } from '../components/announcements';
import CodePicker from './CodePicker';
import { ANNOUNCEMENT_TYPES, ANNOUNCEMENT_URL, MAX_ANNOUNCEMENT_LENGTH, PREVIEW_LANGUAGES } from '../constants/app.constant';
import { Announcement, AnnouncementType } from '../interfaces/Interfaces';

/** Creates an announcement, or changes the given one. Remount it (via `key`) to load another. */
function AnnouncementForm({ item, onSaved, onCancel }: { item: Announcement | null; onSaved: () => void; onCancel: () => void }) {
    const { t, i18n } = useTranslation();
    const [type, setType] = useState<AnnouncementType>(item?.type ?? 'discounts');
    const [text, setText] = useState(item?.text ?? '');
    const [translation, setTranslation] = useState(item?.translation ?? '');
    // Only for the preview: visitors get the text of the language they chose.
    const [language, setLanguage] = useState(i18n.resolvedLanguage ?? 'en');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    // There is something to compare only with both texts. Until then the main one is previewed.
    const bilingual = Boolean(text.trim() && translation.trim());
    const previewLanguage = bilingual ? language : 'en';
    const preview = announcementText({ text, translation }, previewLanguage);

    /** Adds the code, in bold, to the end of the texts that are written and do not have it yet. */
    const addCode = (code: string) => {
        const add = (value: string) => (value.includes(code) ? value : `${value.trimEnd()} **${code}**`.trimStart());
        const newText = add(text);
        const newTranslation = translation.trim() ? add(translation) : translation;
        if (newText.length > MAX_ANNOUNCEMENT_LENGTH || newTranslation.length > MAX_ANNOUNCEMENT_LENGTH) {
            setError(t('adminAnnouncementsPage.codeTooLong'));
            return;
        }
        setError('');
        setText(newText);
        setTranslation(newTranslation);
    };

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        setSaving(true);
        try {
            const response = await apiFetch(item ? `${ANNOUNCEMENT_URL}${item.id}/` : ANNOUNCEMENT_URL, {
                method: item ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type, text, translation }),
            });
            if (response.ok) return onSaved();
            setError(errorMessage(await response.json().catch(() => null), t('adminAnnouncementsPage.saveError')));
        } catch {
            setError(t('common.serverError'));
        }
        setSaving(false);
    };

    const textProps = { size: 'small', multiline: true, slotProps: { htmlInput: { maxLength: MAX_ANNOUNCEMENT_LENGTH } } } as const;

    return (
        <Paper className="rounded-lg p-4 shadow-md sm:p-6">
            <form onSubmit={save} aria-labelledby="announcement-form-title" className="grid gap-4">
                <Typography variant="h6" component="h2" id="announcement-form-title">
                    {t(item ? 'adminAnnouncementsPage.editTitle' : 'adminAnnouncementsPage.new')}
                </Typography>
                <TextField select label={t('adminAnnouncementsPage.type')} size="small" className="sm:w-60" value={type} onChange={(e) => setType(e.target.value as AnnouncementType)}>
                    {ANNOUNCEMENT_TYPES.map((value) => <MenuItem key={value} value={value}>{t(`adminAnnouncementsPage.types.${value}`)}</MenuItem>)}
                </TextField>
                {type === 'discounts' && <CodePicker onPick={addCode} />}
                <TextField {...textProps} required label={t('adminAnnouncementsPage.text')} helperText={t('adminAnnouncementsPage.textHelp')} value={text} onChange={(e) => setText(e.target.value)} />
                <TextField {...textProps} label={t('adminAnnouncementsPage.translation')} helperText={t('adminAnnouncementsPage.translationHelp')} value={translation} onChange={(e) => setTranslation(e.target.value)} />
                <div className="grid justify-items-start gap-2">
                    <Typography variant="subtitle1" component="h3" id="announcement-preview-title">{t('adminAnnouncementsPage.preview')}</Typography>
                    <ToggleButtonGroup exclusive size="small" disabled={!bilingual} aria-label={t('adminAnnouncementsPage.previewLanguage')} value={previewLanguage} onChange={(_, value) => value && setLanguage(value)}>
                        {PREVIEW_LANGUAGES.map(({ code, label }) => <ToggleButton key={code} value={code}>{label}</ToggleButton>)}
                    </ToggleButtonGroup>
                    <Box role="region" aria-labelledby="announcement-preview-title" className="min-h-10 justify-self-stretch rounded px-3 py-2 text-center text-sm" sx={{ bgcolor: 'primary.dark', color: 'primary.contrastText' }}>
                        {preview.trim() ? <AnnouncementText>{preview}</AnnouncementText> : <span className="opacity-70">{t('adminAnnouncementsPage.previewEmpty')}</span>}
                    </Box>
                </div>
                <div className="flex justify-end gap-2">
                    {item && <Button onClick={onCancel} disabled={saving}>{t('common.cancel')}</Button>}
                    <Button type="submit" variant="contained" disabled={saving || !text.trim()}>
                        {saving ? t('common.saving') : t('common.save')}
                    </Button>
                </div>
                {error && <Alert severity="error">{error}</Alert>}
            </form>
        </Paper>
    );
}

export default AnnouncementForm;

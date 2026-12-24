import { FormEvent, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmailIcon from '@mui/icons-material/EmailOutlined';
import LocationOnIcon from '@mui/icons-material/LocationOnOutlined';
import PhoneIcon from '@mui/icons-material/PhoneOutlined';
import PhotoCameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { eventOptions } from '../admin/resources';
import { errorMessage } from '../auth/api';
import { useSettings } from '../settings/settingsStore';

function Contact() {
    const { t } = useTranslation();
    const settings = useSettings();
    // Shown to clients before and after they send a message.
    const responseTime = t('contactPage.responseTimeValue');
    const sessionOptions = [...eventOptions(), { value: 'other', label: t('contactPage.other') }];
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const [sentTo, setSentTo] = useState('');

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        // Optional fields left empty are not sent.
        const payload = Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value));
        setError('');
        setSending(true);
        try {
            const response = await fetch('/api/contact/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!response.ok) {
                setError(errorMessage(await response.json().catch(() => null)));
                return;
            }
            setSentTo(String(payload.email));
        } catch {
            setError(t('common.serverError'));
        } finally {
            setSending(false);
        }
    };

    const details = [
        { Icon: PhoneIcon, label: t('contactPage.phoneLabel'), value: <Link href={`tel:${settings.contact_phone.replace(/\s/g, '')}`} color="inherit">{settings.contact_phone}</Link> },
        { Icon: EmailIcon, label: t('contactPage.emailLabel'), value: <Link href={`mailto:${settings.contact_email}`} color="inherit">{settings.contact_email}</Link> },
        { Icon: LocationOnIcon, label: t('contactPage.addressLabel'), value: settings.contact_address },
    ];

    return (
        <div className="w-full max-w-6xl">
            <div className="mb-2 flex flex-col items-center gap-2 text-center">
                <PhotoCameraIcon color="primary" className="text-6xl" aria-hidden />
                <Typography variant="h3" component="h1" className="font-medium">{t('contactPage.title')}</Typography>
            </div>
            <Typography className="mb-6 text-center text-gray-600">{t('contactPage.intro')}</Typography>

            {/* Get in touch on the left, the form on the right; one below the other on phones. */}
            <div className="grid items-start gap-6 md:grid-cols-[2fr_3fr]">
                <Paper component="section" aria-labelledby="get-in-touch" className="rounded-lg bg-gray-100 p-4 shadow-md sm:p-6">
                    <Typography id="get-in-touch" variant="h6" component="h2" gutterBottom>{t('contactPage.getInTouch')}</Typography>
                    <Typography variant="body2" className="mb-4 text-gray-600">{t('contactPage.getInTouchText')}</Typography>
                    <ul className="flex flex-col gap-4">
                        {details.map(({ Icon, label, value }) => (
                            <li key={label} className="flex items-start gap-3">
                                <Icon color="primary" className="mt-0.5" />
                                <div className="min-w-0 wrap-anywhere">
                                    <Typography variant="body2" className="text-gray-600">{label}</Typography>
                                    <Typography>{value}</Typography>
                                </div>
                            </li>
                        ))}
                        <li className="flex items-start gap-3 border-t border-gray-200 pt-4">
                            <ScheduleIcon color="primary" className="mt-0.5" />
                            <Typography>
                                <Trans i18nKey="contactPage.responseTime" values={{ time: responseTime }} components={{ strong: <strong /> }} />
                            </Typography>
                        </li>
                    </ul>
                </Paper>

                {sentTo ? (
                    <Alert severity="success" action={<Button color="inherit" onClick={() => setSentTo('')}>{t('contactPage.sendAnother')}</Button>}>
                        {t('contactPage.sent', { email: sentTo, time: responseTime })}
                    </Alert>
                ) : (
                    // Light grey, with white fields that stand out on it.
                    <Paper component="form" onSubmit={handleSubmit} className="rounded-lg bg-gray-100 p-4 shadow-md sm:p-6 [&_.MuiInputBase-root]:bg-white">
                        {/* Two fields per row; one per row on phones. */}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <TextField label={t('contactPage.name')} name="name" autoComplete="name" required fullWidth slotProps={{ htmlInput: { maxLength: 100 } }} />
                            <TextField label={t('contactPage.email')} name="email" type="email" autoComplete="email" required fullWidth />
                            <TextField label={t('contactPage.phone')} name="phone" type="tel" autoComplete="tel" fullWidth slotProps={{ htmlInput: { maxLength: 30 } }} />
                            <TextField label={t('contactPage.preferredDate')} name="date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} />
                            <TextField label={t('contactPage.sessionType')} name="event" select defaultValue="" required fullWidth className="sm:col-span-2">
                                {sessionOptions.map((option) => (
                                    <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                                ))}
                            </TextField>
                            <TextField label={t('contactPage.message')} name="message" multiline minRows={5} required fullWidth className="sm:col-span-2" slotProps={{ htmlInput: { maxLength: 5000 } }} />
                        </div>
                        <Button type="submit" variant="contained" disabled={sending} className="mt-4">
                            {sending ? t('common.sending') : t('contactPage.submit')}
                        </Button>
                        {error && <Alert severity="error" className="mt-4">{error}</Alert>}
                    </Paper>
                )}
            </div>
        </div>
    );
}

export default Contact;

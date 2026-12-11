import { FormEvent, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { EVENT_OPTIONS } from '../admin/resources';
import { errorMessage } from '../auth/api';

// Shown to clients before and after they send a message.
const RESPONSE_TIME = '24 to 48 hours';

const SESSION_OPTIONS = [...EVENT_OPTIONS, { value: 'other', label: 'Other' }];

function Contact() {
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
            setError('Could not reach the server. Please try again.');
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="w-full max-w-4xl">
            <Typography variant="h4" component="h1" gutterBottom className="text-center">Contact</Typography>
            <Typography className="text-gray-600">
                Tell me about the session you have in mind and I'll get back to you by email.
            </Typography>
            <div className="my-4 flex items-center gap-2">
                <ScheduleIcon color="primary" />
                <Typography>Usual response time: <strong>{RESPONSE_TIME}</strong></Typography>
            </div>

            {sentTo ? (
                <Alert severity="success" action={<Button color="inherit" onClick={() => setSentTo('')}>Send another</Button>}>
                    Your message was sent. You'll get a reply at {sentTo} within {RESPONSE_TIME}.
                </Alert>
            ) : (
                <Paper component="form" onSubmit={handleSubmit} className="rounded-lg p-4 shadow-md sm:p-6">
                    <div className="grid gap-4 sm:grid-cols-6">
                        <div className="sm:col-span-3">
                            <TextField label="Name" name="name" autoComplete="name" required fullWidth slotProps={{ htmlInput: { maxLength: 100 } }} />
                        </div>
                        <div className="sm:col-span-3">
                            <TextField label="Email" name="email" type="email" autoComplete="email" required fullWidth />
                        </div>
                        <div className="sm:col-span-2">
                            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" fullWidth slotProps={{ htmlInput: { maxLength: 30 } }} />
                        </div>
                        <div className="sm:col-span-2">
                            <TextField label="Type of session" name="event" select defaultValue="" required fullWidth>
                                {SESSION_OPTIONS.map((option) => (
                                    <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                                ))}
                            </TextField>
                        </div>
                        <div className="sm:col-span-2">
                            <TextField label="Preferred date" name="date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} />
                        </div>
                        <div className="sm:col-span-6">
                            <TextField label="Message" name="message" multiline minRows={5} required fullWidth slotProps={{ htmlInput: { maxLength: 5000 } }} />
                        </div>
                    </div>
                    <Button type="submit" variant="contained" disabled={sending} className="mt-4">
                        {sending ? 'Sending...' : 'Send message'}
                    </Button>
                    {error && <Alert severity="error" className="mt-4">{error}</Alert>}
                </Paper>
            )}
        </div>
    );
}

export default Contact;

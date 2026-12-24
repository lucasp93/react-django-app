import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import OptionsEditor from '../admin/OptionsEditor';
import { apiFetch, errorMessage } from '../auth/api';
import { SETTINGS_TABS, SETTINGS_URL, SETTINGS_USAGE_URL } from '../constants/app.constant';
import { setSettings } from '../settings/settingsStore';
import type { AppSettings, SettingsTab, SettingsUsage } from '../interfaces/Interfaces';

/** The API nests the errors of the lists: this gets their texts out. */
const texts = (error: unknown): string[] =>
    typeof error === 'string' ? [error] : Object.values(error ?? {}).flatMap(texts);

/** Admin page of the values of the website that can be changed without a deployment. */
function AdminSettings() {
    const { t, i18n } = useTranslation();
    const [tab, setTab] = useState<SettingsTab>('orders');
    const [draft, setDraft] = useState<AppSettings | null>(null);
    // What is in the database, and what uses its lists.
    const [stored, setStored] = useState<AppSettings | null>(null);
    const [usage, setUsage] = useState<SettingsUsage>({ album_types: {}, roles: {} });
    // Bumped on each save, so that the lists lock the identifiers that are now saved.
    const [version, setVersion] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    // Loaded again here: saving values that could not be read would overwrite the real ones.
    useEffect(() => {
        let stale = false;
        (async () => {
            try {
                const responses = await Promise.all([apiFetch(SETTINGS_URL), apiFetch(SETTINGS_USAGE_URL)]);
                const [data, used] = await Promise.all(responses.map((response) => response.json().catch(() => null)));
                if (stale) return;
                if (responses.every((response) => response.ok)) {
                    setDraft(data);
                    setStored(data);
                    setUsage(used);
                } else {
                    setError(errorMessage(responses[0].ok ? used : data, i18n.t('adminSettingsPage.loadError')));
                }
            } catch {
                if (!stale) setError(i18n.t('adminSettingsPage.loadError'));
            }
        })();
        return () => {
            stale = true;
        };
    }, [i18n]);

    const set = <K extends keyof AppSettings>(field: K, value: AppSettings[K]) => {
        setNotice('');
        setDraft((current) => current && { ...current, [field]: value });
    };

    /** Saves some settings. Returns them as they are now in the database, or null. */
    const send = async (changes: Partial<AppSettings>): Promise<AppSettings | null> => {
        setError('');
        setNotice('');
        setSaving(true);
        try {
            const response = await apiFetch(SETTINGS_URL, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(changes),
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                const messages = Object.entries(data ?? {}).map(([field, value]) =>
                    field === 'detail' ? texts(value).join(' ') : `${t(`adminSettingsPage.fields.${field}`)}: ${[...new Set(texts(value))].join(' ')}`);
                setError(messages.join(' ') || t('adminSettingsPage.saveError'));
                return null;
            }
            setStored(data);
            setSettings(data);
            setNotice(t('adminSettingsPage.saved'));
            return data;
        } catch {
            setError(t('common.serverError'));
            return null;
        } finally {
            setSaving(false);
        }
    };

    // Saves the fields of the open tab only.
    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!draft) return;
        const fields = SETTINGS_TABS[tab];
        const data = await send(Object.fromEntries(fields.map((field) => [field, draft[field]])));
        if (!data) return;
        // What the other tabs have not saved is kept.
        setDraft({ ...draft, ...Object.fromEntries(fields.map((field) => [field, data[field]])) });
        setVersion((current) => current + 1);
    };

    // Saved at once, as deleting elsewhere in the admin pages. Other changes of the list are not.
    const remove = async (field: 'album_types' | 'roles', value: string) => {
        if (!draft || !stored || !window.confirm(t('adminSettingsPage.removeConfirm', { name: value }))) return;
        if (await send({ [field]: stored[field].filter((option) => option.value !== value) })) {
            setDraft((current) => current && { ...current, [field]: current[field].filter((option) => option.value !== value) });
        }
    };

    const input = (field: keyof AppSettings, type = 'text') => draft && (
        <TextField
            size="small"
            type={type}
            label={t(`adminSettingsPage.fields.${field}`)}
            value={String(draft[field])}
            // An emptied number is sent as it is, so that the server says it is missing.
            onChange={(e) => set(field, (type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value) as never)}
        />
    );

    return (
        <div className="flex w-full max-w-4xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">{t('adminSettingsPage.title')}</Typography>
            {!draft
                ? error ? <Alert severity="error">{error}</Alert> : <CircularProgress className="self-center" />
                : (
                    <Paper className="rounded-lg shadow-md">
                        <Tabs
                            value={tab}
                            onChange={(_, next: SettingsTab) => {
                                setTab(next);
                                setError('');
                                setNotice('');
                            }}
                            variant="scrollable"
                            scrollButtons="auto"
                            allowScrollButtonsMobile
                            aria-label={t('adminSettingsPage.sections')}
                            className="border-b border-gray-200"
                        >
                            {(Object.keys(SETTINGS_TABS) as SettingsTab[]).map((name) => (
                                <Tab key={name} value={name} id={`settings-tab-${name}`} aria-controls="settings-panel" label={t(`adminSettingsPage.tabs.${name}`)} />
                            ))}
                        </Tabs>
                        <form
                            noValidate
                            onSubmit={save}
                            role="tabpanel"
                            id="settings-panel"
                            aria-labelledby={`settings-tab-${tab}`}
                            className="flex flex-col gap-4 p-4 sm:p-6"
                        >
                            {tab === 'orders' && (
                                <>
                                    {input('max_quantity', 'number')}
                                    {input('max_new_codes', 'number')}
                                    {input('currency_symbol')}
                                    <fieldset className="flex flex-col gap-2">
                                        <Typography component="legend" variant="subtitle1" className="font-medium">{t('adminSettingsPage.fields.order_statuses')}</Typography>
                                        <Typography variant="body2" className="text-gray-600">{t('adminSettingsPage.statusesHelp')}</Typography>
                                        {draft.order_statuses.map((status) => (
                                            <label key={status.value} className="flex items-center gap-3">
                                                <input
                                                    type="color"
                                                    value={status.color}
                                                    onChange={(e) => set('order_statuses', draft.order_statuses.map((one) => (one.value === status.value ? { ...one, color: e.target.value } : one)))}
                                                    className="h-9 w-14 cursor-pointer"
                                                />
                                                {t(`orderStatus.${status.value}`)}
                                            </label>
                                        ))}
                                    </fieldset>
                                </>
                            )}
                            {tab === 'albums' && (
                                <>
                                    {input('max_featured_photos', 'number')}
                                    <OptionsEditor
                                        title={t('adminSettingsPage.fields.album_types')}
                                        help={t('adminSettingsPage.albumTypesHelp')}
                                        options={draft.album_types}
                                        key={version}
                                        saved={stored?.album_types.map((option) => option.value) ?? []}
                                        used={usage.album_types}
                                        onRemove={(value) => remove('album_types', value)}
                                        onChange={(next) => set('album_types', next)}
                                    />
                                </>
                            )}
                            {tab === 'users' && (
                                <>
                                    <OptionsEditor
                                        title={t('adminSettingsPage.fields.roles')}
                                        help={t('adminSettingsPage.rolesHelp')}
                                        options={draft.roles}
                                        fixed={['admin', 'user']}
                                        key={version}
                                        saved={stored?.roles.map((option) => option.value) ?? []}
                                        used={usage.roles}
                                        onRemove={(value) => remove('roles', value)}
                                        onChange={(next) => set('roles', next)}
                                    />
                                    {input('about_me_photo_url', 'url')}
                                </>
                            )}
                            {tab === 'contact' && (
                                <>
                                    {input('contact_phone', 'tel')}
                                    {input('contact_email', 'email')}
                                    {input('contact_address')}
                                    <Typography variant="subtitle1" component="h2" className="font-medium">{t('adminSettingsPage.social')}</Typography>
                                    <Typography variant="body2" className="text-gray-600">{t('adminSettingsPage.socialHelp')}</Typography>
                                    {input('instagram_url', 'url')}
                                    {input('twitter_url', 'url')}
                                    {input('linkedin_url', 'url')}
                                </>
                            )}
                            {error && <Alert severity="error">{error}</Alert>}
                            {notice && <Alert severity="success">{notice}</Alert>}
                            <Button type="submit" variant="contained" disabled={saving} className="self-start">
                                {saving ? t('common.saving') : t('common.save')}
                            </Button>
                        </form>
                    </Paper>
                )}
        </div>
    );
}

export default AdminSettings;

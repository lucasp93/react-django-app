import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { apiFetch, errorMessage } from '../auth/api';
import PasswordField from '../components/PasswordField';
import ImageSourceField from './ImageSourceField';
import { uploadImage } from './upload';
import { FieldConfig, FieldValues, ResourceFormProps, ResourceItem } from '../interfaces/Interfaces';
import { DEFAULT_FORM_GRID } from '../constants/app.constant';

function startingValues(fields: FieldConfig[], item?: ResourceItem | null, initial?: FieldValues): FieldValues {
    const values: FieldValues = {};
    for (const field of fields) {
        const source = item ? item[field.name] : initial?.[field.name];
        if (field.type === 'checkbox') {
            values[field.name] = Boolean(source);
        } else if (field.type === 'password') {
            values[field.name] = ''; // Never prefilled; empty on edit keeps the current one.
        } else {
            values[field.name] = source === null || source === undefined ? '' : String(source);
        }
    }
    return values;
}

/**
 * Create/update form shared by the admin pages and the "add" pages.
 * Remount it (via `key`) to load a different record.
 */
function ResourceForm({
    title, endpoint, fields, item, initialValues, lockedFields = [], error, onError, onSaved, onCancel, onDelete,
    gridClassName = DEFAULT_FORM_GRID, centeredActions = false,
}: ResourceFormProps) {
    const { t } = useTranslation();
    const [values, setValues] = useState(() => startingValues(fields, item, initialValues));
    const [saving, setSaving] = useState(false);

    const setValue = (name: string, value: string | boolean | File) =>
        setValues((current) => ({ ...current, [name]: value }));

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        onError('');
        setSaving(true);
        const payload = { ...values };
        try {
            // Files from the device go to the storage first, and their path is saved instead.
            for (const field of fields) {
                const value = payload[field.name];
                if (value instanceof File) payload[field.name] = await uploadImage(value);
            }
        } catch (err) {
            onError(err instanceof Error ? err.message : t('common.serverError'));
            setSaving(false);
            return;
        }
        try {
            for (const field of fields) {
                if (field.type === 'password' && item && !payload[field.name]) delete payload[field.name];
            }
            const response = await apiFetch(item ? `${endpoint}${item.id}/` : endpoint, {
                method: item ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!response.ok) {
                onError(errorMessage(await response.json().catch(() => null)));
                return;
            }
            onSaved();
        } catch {
            onError(t('common.serverError'));
        } finally {
            setSaving(false);
        }
    };

    const renderField = (field: FieldConfig) => {
        const disabled = lockedFields.includes(field.name);
        const value = values[field.name];

        if (field.type === 'checkbox') {
            return (
                <FormControlLabel
                    label={field.label}
                    className="whitespace-nowrap"
                    control={
                        <Checkbox
                            checked={Boolean(value)}
                            disabled={disabled}
                            onChange={(e) => setValue(field.name, e.target.checked)}
                        />
                    }
                />
            );
        }

        if (field.type === 'select') {
            const options = field.options ?? [];
            const labelId = `field-${field.name}-label`;
            return (
                <FormControl size="small" fullWidth required={field.required} disabled={disabled}>
                    <InputLabel id={labelId}>{field.label}</InputLabel>
                    <Select
                        labelId={labelId}
                        label={field.label}
                        // Options may still be loading: an unknown value would make MUI warn.
                        value={options.some((option) => option.value === value) ? String(value) : ''}
                        onChange={(e) => setValue(field.name, e.target.value)}
                    >
                        {options.map((option) => (
                            <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
            );
        }

        if (field.type === 'image') {
            const saved = item?.[field.name];
            return (
                <ImageSourceField
                    label={field.label}
                    value={value instanceof File ? value : String(value ?? '')}
                    initialValue={typeof saved === 'string' ? saved : ''}
                    required={field.required}
                    disabled={disabled}
                    onChange={(next) => setValue(field.name, next)}
                />
            );
        }

        if (field.type === 'password') {
            return (
                <PasswordField
                    label={item ? t('resourceForm.newOptional', { field: field.label.toLowerCase() }) : field.label}
                    size="small"
                    fullWidth
                    required={!item}
                    disabled={disabled}
                    autoComplete="new-password"
                    value={String(value)}
                    onChange={(e) => setValue(field.name, e.target.value)}
                />
            );
        }

        return (
            <TextField
                label={field.label}
                type={field.type ?? 'text'}
                size="small"
                fullWidth
                required={field.required}
                disabled={disabled}
                autoComplete="off"
                value={String(value)}
                onChange={(e) => setValue(field.name, e.target.value)}
            />
        );
    };

    return (
        // noValidate: every validation error comes from the API and shows in the Alert.
        <Paper component="form" noValidate onSubmit={handleSubmit} className="w-full rounded-lg p-4 shadow-md sm:p-6">
            <Typography variant="h6" component="h2" className="mb-4">{title}</Typography>
            <div className={`grid items-center gap-4 ${gridClassName}`}>
                {fields.map((field) => (
                    // The image field is larger, so it takes a whole row.
                    <div key={field.name} className={field.type === 'image' ? 'col-span-full' : undefined}>
                        {renderField(field)}
                    </div>
                ))}
            </div>
            <div className={`mt-4 flex gap-2 ${centeredActions ? 'justify-center' : ''}`}>
                <Button type="submit" variant="contained" disabled={saving}>
                    {saving ? t('common.saving') : t('common.save')}
                </Button>
                {onCancel && <Button onClick={onCancel} disabled={saving}>{t('common.cancel')}</Button>}
                {onDelete && <Button color="error" onClick={onDelete} disabled={saving} className="ml-auto">{t('common.delete')}</Button>}
            </div>
            {error && <Alert severity="error" className="mt-4">{error}</Alert>}
        </Paper>
    );
}

export default ResourceForm;

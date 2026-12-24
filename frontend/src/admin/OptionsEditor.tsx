import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { LANGUAGES } from '../constants/app.constant';
import type { LabeledOption, OptionsEditorProps } from '../interfaces/Interfaces';

/** Edits a list such as the album types: each one has a value, which does not change, and its names. */
function OptionsEditor({ title, help, options, fixed = [], saved, used, onRemove, onChange }: OptionsEditorProps) {
    const { t } = useTranslation();
    // Only the value of a new row can be typed: the saved ones may be used by albums or users.
    const [added, setAdded] = useState<number[]>([]);

    const change = (index: number, option: LabeledOption) => onChange(options.map((one, i) => (i === index ? option : one)));

    return (
        <fieldset className="flex flex-col gap-3">
            <Typography component="legend" variant="subtitle1" className="font-medium">{title}</Typography>
            <Typography variant="body2" className="text-gray-600">{help}</Typography>
            {options.map((option, index) => {
                const isNew = added.includes(index) || !saved.includes(option.value);
                const name = option.value || String(index + 1);
                const count = isNew ? 0 : used[option.value] ?? 0;
                return (
                    <div key={index} className="flex flex-wrap items-center gap-2">
                        <TextField
                            size="small"
                            label={t('adminSettingsPage.value')}
                            value={option.value}
                            disabled={!isNew}
                            onChange={(e) => {
                                setAdded((current) => (current.includes(index) ? current : [...current, index]));
                                change(index, { ...option, value: e.target.value.toLowerCase() });
                            }}
                        />
                        {LANGUAGES.map(({ code }) => (
                            <TextField
                                key={code}
                                size="small"
                                label={t('adminSettingsPage.name', { language: code.toUpperCase() })}
                                value={option.labels[code as keyof LabeledOption['labels']]}
                                onChange={(e) => change(index, { ...option, labels: { ...option.labels, [code]: e.target.value } })}
                            />
                        ))}
                        {/* A disabled button shows no tooltip of its own. */}
                        <span title={count ? t('adminSettingsPage.inUse', { count }) : undefined}>
                            <IconButton
                                color="error"
                                aria-label={t('adminSettingsPage.remove', { name })}
                                disabled={count > 0 || (!isNew && fixed.includes(option.value))}
                                onClick={() => {
                                    if (!isNew) {
                                        onRemove(option.value);
                                        return;
                                    }
                                    setAdded((current) => current.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)));
                                    onChange(options.filter((_, i) => i !== index));
                                }}
                            >
                                <DeleteIcon />
                            </IconButton>
                        </span>
                        {count > 0 && <Typography variant="body2" className="text-gray-600">{t('adminSettingsPage.inUse', { count })}</Typography>}
                    </div>
                );
            })}
            <Button
                startIcon={<AddIcon />}
                className="self-start"
                onClick={() => {
                    setAdded((current) => [...current, options.length]);
                    onChange([...options, { value: '', labels: { en: '', es: '' } }]);
                }}
            >
                {t('adminSettingsPage.add')}
            </Button>
        </fieldset>
    );
}

export default OptionsEditor;

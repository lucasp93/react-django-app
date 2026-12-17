import { DragEvent, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import CloudUploadIcon from '@mui/icons-material/CloudUploadOutlined';
import LinkIcon from '@mui/icons-material/Link';
import { isWebUrl } from './upload';
import { ImageSource, ImageSourceFieldProps } from '../interfaces/Interfaces';

/** Sets a photo from a web address, or from a file of the device, chosen or dragged. */
function ImageSourceField({ label, value, initialValue, required, disabled, onChange }: ImageSourceFieldProps) {
    const { t } = useTranslation();
    const sourceLabelId = useId();
    // A saved path that is not a web address is a file already in the storage.
    const savedSource: ImageSource = initialValue && !isWebUrl(initialValue) ? 'device' : 'url';
    const [source, setSource] = useState<ImageSource>(savedSource);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState('');
    const [preview, setPreview] = useState('');

    // Frees the memory of the previous preview.
    useEffect(() => () => {
        if (preview) URL.revokeObjectURL(preview);
    }, [preview]);

    const changeSource = (next: ImageSource | null) => {
        if (!next || next === source) return;
        setSource(next);
        setError('');
        setPreview('');
        onChange(next === savedSource ? initialValue : '');
    };

    const chooseFile = (file: File | undefined) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setError(t('imageField.onlyImages'));
            return;
        }
        setError('');
        // Not available in every environment, such as the tests.
        setPreview(typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '');
        onChange(file);
    };

    const removeFile = () => {
        setPreview('');
        onChange('');
    };

    const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) chooseFile(event.dataTransfer.files[0]);
    };

    const file = value instanceof File ? value : null;
    const savedPath = source === 'device' && typeof value === 'string' ? value : '';

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
                <Typography id={sourceLabelId} variant="body2" className="text-gray-600">
                    {label}{required && ' *'}
                </Typography>
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={source}
                    onChange={(_, next: ImageSource | null) => changeSource(next)}
                    disabled={disabled}
                    aria-labelledby={sourceLabelId}
                >
                    <ToggleButton value="url" className="gap-1 normal-case"><LinkIcon fontSize="small" />{t('imageField.fromUrl')}</ToggleButton>
                    <ToggleButton value="device" className="gap-1 normal-case"><CloudUploadIcon fontSize="small" />{t('imageField.fromDevice')}</ToggleButton>
                </ToggleButtonGroup>
            </div>

            {source === 'url' ? (
                <TextField
                    label={label}
                    type="url"
                    size="small"
                    fullWidth
                    required={required}
                    disabled={disabled}
                    autoComplete="off"
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => onChange(e.target.value)}
                />
            ) : file || savedPath ? (
                <div className="flex items-center gap-3 rounded-lg border border-gray-300 p-2">
                    {preview && <img src={preview} alt="" className="size-14 shrink-0 rounded bg-gray-200 object-cover" />}
                    <Typography variant="body2" className="min-w-0 grow truncate">
                        {file ? file.name : t('imageField.currentFile', { path: savedPath })}
                    </Typography>
                    <IconButton
                        size="small"
                        disabled={disabled}
                        aria-label={t('imageField.removeFile', { name: file?.name ?? savedPath })}
                        onClick={removeFile}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>
            ) : (
                <label
                    onDragOver={(event) => {
                        event.preventDefault();
                        if (!disabled) setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    className={`flex flex-col items-center gap-1 rounded-lg border-2 border-dashed p-6 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-blue-600 ${
                        disabled ? 'cursor-default border-gray-200 text-gray-400' : 'cursor-pointer text-gray-600 hover:border-gray-400'
                    } ${dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
                >
                    <CloudUploadIcon className="text-4xl" />
                    <span className="text-sm">
                        {t('imageField.dropHere')} <span className="font-medium text-blue-700">{t('imageField.chooseFile')}</span>
                    </span>
                    <input
                        type="file"
                        accept="image/*"
                        disabled={disabled}
                        aria-label={t('imageField.fileInput', { label })}
                        onChange={(e) => {
                            chooseFile(e.target.files?.[0]);
                            e.target.value = ''; // Lets the same file be chosen again after removing it.
                        }}
                        className="sr-only"
                    />
                </label>
            )}
            {error && <FormHelperText error>{error}</FormHelperText>}
        </div>
    );
}

export default ImageSourceField;

import { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField, { TextFieldProps } from '@mui/material/TextField';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'label' | 'slotProps'> & { label: string };

/** Password input with a button to show what was typed. It starts hidden. */
function PasswordField({ label, ...props }: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);
    const action = visible ? 'Hide' : 'Show';
    // "Show new password", without the "(optional)" of the label.
    const name = label.replace(/ \(.*\)$/, '').toLowerCase();

    return (
        <TextField
            {...props}
            label={label}
            type={visible ? 'text' : 'password'}
            slotProps={{
                input: {
                    endAdornment: (
                        <InputAdornment position="end">
                            <IconButton
                                aria-label={`${action} ${name}`}
                                title={`${action} ${name}`}
                                disabled={props.disabled}
                                // Keeps the cursor in the input, and phone keyboards open.
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => setVisible((current) => !current)}
                                edge="end"
                            >
                                {visible ? <VisibilityOffIcon /> : <VisibilityIcon />}
                            </IconButton>
                        </InputAdornment>
                    ),
                },
                htmlInput: {
                    // While visible it is a text input: browsers must not correct it, or send it to a spell checker.
                    autoCapitalize: 'none',
                    autoCorrect: 'off',
                    spellCheck: false,
                    // Edge adds its own show button.
                    className: '[&::-ms-reveal]:hidden',
                },
            }}
        />
    );
}

export default PasswordField;

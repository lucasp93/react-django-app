import * as React from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@mui/material/Button';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import LanguageIcon from '@mui/icons-material/Language';
import { currentLanguage } from '../i18n';
import { LANGUAGES } from '../constants/app.constant';

/** Header dropdown to choose the language of the app, among those in project.inlang/settings.json. */
function LanguageSelector() {
    const { t, i18n } = useTranslation();
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const current = currentLanguage();

    const choose = (code: string) => {
        setAnchorEl(null);
        i18n.changeLanguage(code);
    };

    return (
        <>
            <Tooltip title={t('languageSelector.changeLanguage')} describeChild>
                <Button
                    color="inherit"
                    aria-label={t('languageSelector.current', { name: current.name })}
                    aria-haspopup="menu"
                    aria-expanded={Boolean(anchorEl)}
                    onClick={(event) => setAnchorEl(event.currentTarget)}
                    startIcon={<LanguageIcon />}
                    endIcon={<KeyboardArrowDownIcon />}
                    className="min-w-0 normal-case"
                >
                    {current.label}
                </Button>
            </Tooltip>
            <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={() => setAnchorEl(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                {LANGUAGES.map(({ code, label, name }) => (
                    <MenuItem key={code} lang={code} selected={code === current.code} onClick={() => choose(code)}>
                        {name} ({label})
                    </MenuItem>
                ))}
            </Menu>
        </>
    );
}

export default LanguageSelector;

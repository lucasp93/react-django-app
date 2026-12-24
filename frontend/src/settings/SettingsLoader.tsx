import { ReactNode, useEffect, useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import { loadSettings } from './settingsStore';

/** Shows the website once its settings are known, so that it never shows other values first. */
function SettingsLoader({ children }: { children: ReactNode }) {
    const [ready, setReady] = useState(false);

    useEffect(() => {
        loadSettings().finally(() => setReady(true));
    }, []);

    return ready ? children : <CircularProgress className="m-auto mt-16 block" />;
}

export default SettingsLoader;

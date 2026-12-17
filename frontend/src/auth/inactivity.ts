import { getToken } from './api';
import { ACTIVITY_CHECK_INTERVAL_MS, ACTIVITY_EVENTS, ACTIVITY_THROTTLE_MS, IDLE_TIMEOUT_MS, LAST_ACTIVITY_KEY, PING_INTERVAL_MS } from '../constants/app.constant';

export const markActive = () => localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));

export function isIdle(): boolean {
    const last = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    return last > 0 && Date.now() - last >= IDLE_TIMEOUT_MS;
}

/**
 * Follows what the user does while logged in. Requests are not enough: reading
 * or filling in a long form makes none. Returns a function that stops it.
 */
export function watchActivity(onIdle: () => void, ping: () => void): () => void {
    let lastSeen = 0;
    let lastPing = Date.now();

    const check = () => {
        if (getToken() && isIdle()) onIdle();
    };

    const onActivity = () => {
        const now = Date.now();
        if (now - lastSeen < ACTIVITY_THROTTLE_MS || !getToken()) return;
        lastSeen = now;
        // Checked first: timers stop while the computer sleeps, and waking it up is activity too.
        if (isIdle()) {
            onIdle();
            return;
        }
        markActive();
        if (now - lastPing >= PING_INTERVAL_MS) {
            lastPing = now;
            ping();
        }
    };

    if (!isIdle()) markActive();
    // Capturing, as some components stop the propagation of their events.
    const options = { capture: true, passive: true };
    for (const type of ACTIVITY_EVENTS) window.addEventListener(type, onActivity, options);
    const timer = window.setInterval(check, ACTIVITY_CHECK_INTERVAL_MS);

    return () => {
        for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, onActivity, options);
        window.clearInterval(timer);
    };
}

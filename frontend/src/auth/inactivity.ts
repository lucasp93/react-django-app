import { getToken } from './api';

/** Also AUTH_IDLE_TIMEOUT in backend/core/settings.py, which is what enforces it. */
export const IDLE_TIMEOUT_MS = 30 * 60_000;
/** How often, at most, the backend is told that the user is active. */
export const PING_INTERVAL_MS = 30_000;
/** Fired when the session is closed for inactivity. */
export const SESSION_IDLE_EVENT = 'auth:session-idle';

const CHECK_INTERVAL_MS = 5_000;
const THROTTLE_MS = 1_000;
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
// In localStorage, so that being active in one tab keeps the others open.
const LAST_ACTIVITY_KEY = 'auth_last_activity';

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
        if (now - lastSeen < THROTTLE_MS || !getToken()) return;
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
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);

    return () => {
        for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, onActivity, options);
        window.clearInterval(timer);
    };
}

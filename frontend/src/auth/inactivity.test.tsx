import { setToken, clearToken } from './api';
import { isIdle, markActive, watchActivity } from './inactivity';
import { IDLE_TIMEOUT_MS, PING_INTERVAL_MS } from '../constants/app.constant';

const MINUTE = 60_000;
const onIdle = jest.fn();
const ping = jest.fn();
let stop = () => {};

const act = (type = 'keydown') => window.dispatchEvent(new Event(type));

beforeEach(() => {
    jest.useFakeTimers();
    onIdle.mockClear();
    ping.mockClear();
    setToken('abc');
});

afterEach(() => {
    stop();
    stop = () => {};
    jest.useRealTimers();
});

it('allows thirty minutes', () => {
    expect(IDLE_TIMEOUT_MS).toBe(30 * MINUTE);
});

describe('isIdle', () => {
    it.each([null, 'damaged', '0'])('is false without a valid last activity (%s)', (value) => {
        if (value !== null) localStorage.setItem('auth_last_activity', value);
        expect(isIdle()).toBe(false);
    });

    it('turns true at the limit', () => {
        markActive();
        jest.advanceTimersByTime(IDLE_TIMEOUT_MS - 1);
        expect(isIdle()).toBe(false);
        jest.advanceTimersByTime(1);
        expect(isIdle()).toBe(true);
    });
});

describe('watchActivity', () => {
    beforeEach(() => {
        stop = watchActivity(onIdle, ping);
    });

    it('closes the session after thirty minutes without activity', () => {
        jest.advanceTimersByTime(29 * MINUTE);
        expect(onIdle).not.toHaveBeenCalled();
        jest.advanceTimersByTime(MINUTE + 5_000);
        expect(onIdle).toHaveBeenCalled();
    });

    it.each(['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'])('counts %s as activity', (type) => {
        jest.advanceTimersByTime(29 * MINUTE);
        act(type);
        jest.advanceTimersByTime(29 * MINUTE);
        expect(onIdle).not.toHaveBeenCalled();
    });

    it('sees events whose propagation is stopped', () => {
        const button = document.body.appendChild(document.createElement('button'));
        button.addEventListener('keydown', (event) => event.stopPropagation());
        jest.advanceTimersByTime(29 * MINUTE);
        button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
        jest.advanceTimersByTime(29 * MINUTE);
        expect(onIdle).not.toHaveBeenCalled();
        button.remove();
    });

    it('stays open while another tab is active', () => {
        jest.advanceTimersByTime(29 * MINUTE);
        markActive(); // What the other tab does.
        jest.advanceTimersByTime(29 * MINUTE);
        expect(onIdle).not.toHaveBeenCalled();
    });

    it('does not revive a session that expired while the computer slept', () => {
        jest.setSystemTime(Date.now() + 2 * IDLE_TIMEOUT_MS); // The timers did not run.
        act();
        expect(onIdle).toHaveBeenCalledTimes(1);
        expect(ping).not.toHaveBeenCalled();
    });

    it('tells the backend about the activity, at most every 30 seconds', () => {
        expect(PING_INTERVAL_MS).toBe(30_000);
        for (let second = 0; second < 95; second++) {
            act();
            jest.advanceTimersByTime(1_000);
        }
        expect(ping).toHaveBeenCalledTimes(3);
    });

    it('tells the backend nothing without activity', () => {
        jest.advanceTimersByTime(20 * MINUTE);
        expect(ping).not.toHaveBeenCalled();
    });

    it('does nothing without a session', () => {
        clearToken();
        jest.advanceTimersByTime(31 * MINUTE);
        act();
        expect(onIdle).not.toHaveBeenCalled();
        expect(ping).not.toHaveBeenCalled();
    });

    it('stops', () => {
        stop();
        jest.advanceTimersByTime(31 * MINUTE);
        act();
        expect(onIdle).not.toHaveBeenCalled();
    });
});

import '@testing-library/jest-dom';
import { cleanup, configure } from '@testing-library/react';
import { format } from 'node:util';
import i18n from '../src/i18n';
import { DEFAULT_SETTINGS, setSettings } from '../src/settings/settingsStore';
import { mockApi, resetApi, unexpectedRequests } from './api';

configure({ asyncUtilTimeout: 15000 });

class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}

let consoleProblems: string[] = [];

beforeEach(() => {
    // Every test starts in English, whatever the previous one chose.
    i18n.changeLanguage('en');
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');

    Object.assign(window, { ResizeObserver: ResizeObserverStub, scrollTo: jest.fn() });
    window.matchMedia = (query: string) =>
        ({
            matches: false,
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent: () => false,
        }) as MediaQueryList;

    resetApi();
    // Every test starts with the values of app.constant.ts.
    setSettings(DEFAULT_SETTINGS);
    // Asked for when the whole app starts.
    mockApi({ 'GET /api/settings/': DEFAULT_SETTINGS });
    // Asked for by the announcement bar, in every page that has it. A test can declare another text.
    mockApi({ 'GET /api/announcements/?enabled=true': [], 'GET /api/announcements/': [] });
    // Asked for by the code dropdown of the announcement form.
    mockApi({ 'GET /api/discount-codes/?status=unused': [] });

    // A React warning is a bug too. A test that expects one can spy on the console itself.
    consoleProblems = [];
    const record = (...args: unknown[]) => void consoleProblems.push(format(...args));
    jest.spyOn(console, 'error').mockImplementation(record);
    jest.spyOn(console, 'warn').mockImplementation(record);
});

afterEach(() => {
    cleanup();
    expect(consoleProblems).toEqual([]);
    // Components catch failed requests, so an unexpected one would go unnoticed.
    expect(unexpectedRequests()).toEqual([]);
});

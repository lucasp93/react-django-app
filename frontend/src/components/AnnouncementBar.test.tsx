import { act, fireEvent, screen } from '@testing-library/react';
import i18n from '../i18n';
import { mockApi, networkError } from '../../test/api';
import { renderApp } from '../../test/render';
import { ANNOUNCEMENT_DISMISSED_KEY, ANNOUNCEMENT_INTERVAL_MS, ANNOUNCEMENT_TRANSITION_MS } from '../constants/app.constant';
import AnnouncementBar from './AnnouncementBar';

const item = (id: number, text: string, translation = '') => ({ id, type: 'info', text, translation });

const ITEMS = [
    item(1, '**30% off** this month', '**30% de descuento** este mes'),
    item(2, 'Free delivery', 'Envío gratis'),
    item(3, 'Want to be featured?'),
];

const setAnnouncements = (items: unknown[]) => mockApi({ 'GET /api/announcements/?enabled=true': items });

beforeEach(() => setAnnouncements(ITEMS));

/** Renders the bar and waits for the announcements to arrive. */
async function renderBar() {
    const view = renderApp(<AnnouncementBar />);
    await act(async () => {});
    return view;
}

const FIRST = /30% off/;
const SECOND = /Free delivery/;
const THIRD = /Want to be featured/;

/** One whole cycle: the announcement is shown, leaves, and the next one comes in. */
async function next() {
    // In steps, so that React renders between the timers that each step starts.
    await act(async () => void jest.advanceTimersByTime(ANNOUNCEMENT_INTERVAL_MS));
    await act(async () => void jest.advanceTimersByTime(ANNOUNCEMENT_TRANSITION_MS + 100));
}

describe('rotation', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('shows the announcements one at a time, in order, and starts over', async () => {
        await renderBar();
        expect(screen.getByText(FIRST)).toBeInTheDocument();
        expect(screen.queryByText(SECOND)).not.toBeInTheDocument();
        await next();
        expect(screen.getByText(SECOND)).toBeInTheDocument();
        expect(screen.queryByText(FIRST)).not.toBeInTheDocument();
        await next();
        expect(screen.getByText(THIRD)).toBeInTheDocument();
        await next();
        expect(screen.getByText(FIRST)).toBeInTheDocument();
    });

    it('stays on the current one while the pointer is over it', async () => {
        await renderBar();
        fireEvent.mouseEnter(screen.getByRole('region', { name: 'Announcements' }));
        await next();
        expect(screen.getByText(FIRST)).toBeInTheDocument();
        fireEvent.mouseLeave(screen.getByRole('region', { name: 'Announcements' }));
        await next();
        expect(screen.getByText(SECOND)).toBeInTheDocument();
    });
});

it('formats the text', async () => {
    await renderBar();
    expect(screen.getByText('30% off', { selector: 'strong' })).toBeVisible();
});

it('links to the pages of the site', async () => {
    setAnnouncements([item(1, 'Write to us: [Contact us](/contact)')]);
    const { user, location } = await renderBar();
    await user.click(screen.getByRole('link', { name: 'Contact us' }));
    expect(location.path).toBe('/contact');
});

it('shows the translation in Spanish, and the main text where there is none', async () => {
    jest.useFakeTimers();
    try {
        await i18n.changeLanguage('es');
        setAnnouncements([ITEMS[0], ITEMS[2]]);
        await renderBar();
        expect(screen.getByText(/30% de descuento/)).toBeVisible();
        expect(screen.getByRole('region', { name: 'Anuncios' })).toBeVisible();
        await next();
        expect(screen.getByText(THIRD)).toBeInTheDocument();
    } finally {
        jest.useRealTimers();
    }
});

it('is removed with the close button, and stays away for the rest of the session', async () => {
    const { user, unmount } = await renderBar();
    await user.click(screen.getByRole('button', { name: 'Close the announcements' }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(ANNOUNCEMENT_DISMISSED_KEY)).toBe('true');
    unmount();
    await renderBar();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

it('shows nothing when there are no announcements', async () => {
    setAnnouncements([]);
    await renderBar();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

it('does not rotate a single announcement', async () => {
    jest.useFakeTimers();
    try {
        setAnnouncements([item(1, 'Only one')]);
        await renderBar();
        await act(async () => void jest.advanceTimersByTime(ANNOUNCEMENT_INTERVAL_MS * 3));
        expect(screen.getByText('Only one')).toBeVisible();
    } finally {
        jest.useRealTimers();
    }
});

it('shows nothing when the announcements cannot be loaded', async () => {
    mockApi({ 'GET /api/announcements/?enabled=true': networkError });
    await renderBar();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

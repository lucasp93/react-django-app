import CameraAltIcon from '@mui/icons-material/CameraAlt';
import CollectionsIcon from '@mui/icons-material/Collections';
import WavingHandIcon from '@mui/icons-material/WavingHand';
import type { GridLocaleText } from '@mui/x-data-grid';
import { esES } from '@mui/x-data-grid/locales';
import settings from '../../project.inlang/settings.json';
import type { AnnouncementType, Language, MenuOption, NavPage, OrderStatus } from '../interfaces/Interfaces';

// Constants shared by the app. Texts for users are not here: they are in src/locale.

// ── Languages ─────────────────────────────────────────────────────────────────────────────────

/** The languages offered, from project.inlang/settings.json. */
export const LANGUAGES: Language[] = settings.languages;

// ── Session ───────────────────────────────────────────────────────────────────────────────────

export const TOKEN_KEY = 'auth_token';

/** Fired when the backend rejects the stored token, so the app can log out. */
export const SESSION_EXPIRED_EVENT = 'auth:session-expired';

/** Also AUTH_IDLE_TIMEOUT in backend/core/settings.py, which is what enforces it. */
export const IDLE_TIMEOUT_MS = 30 * 60_000;

/** How often, at most, the backend is told that the user is active. */
export const PING_INTERVAL_MS = 30_000;

/** Fired when the session is closed for inactivity. */
export const SESSION_IDLE_EVENT = 'auth:session-idle';

export const ACTIVITY_CHECK_INTERVAL_MS = 5_000;

export const ACTIVITY_THROTTLE_MS = 1_000;

export const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

// In localStorage, so that being active in one tab keeps the others open.
export const LAST_ACTIVITY_KEY = 'auth_last_activity';

// ── Navigation ────────────────────────────────────────────────────────────────────────────────

// Each label is a translation key.
export const NAV_PAGES: NavPage[] = [
    {
        label: 'navBar.portfolio',
        path: '/portfolio',
        items: [
            { label: 'events.wedding', path: '/portfolio/wedding' },
            { label: 'events.birthday', path: '/portfolio/birthday' },
            { label: 'events.family', path: '/portfolio/family' }
        ]
    },
    {
        label: 'navBar.info',
        path: '/info',
        items: [
            { label: 'navBar.experiences', path: '/info/experiences' },
            { label: 'navBar.testimonials', path: '/info/testimonials' }
        ]
    },
    { label: 'navBar.aboutMe', path: '/about-me' },
    { label: 'navBar.contact', path: '/contact' }
];

// The options of the user menu, with their translation keys. Logout has no path: it is handled apart.
export const LOGIN_OPTION: MenuOption = { label: 'navBar.login', path: '/login' };

export const LOGOUT_OPTION: MenuOption = { label: 'navBar.logout', path: '' };

export const ADMIN_MENU_OPTIONS: MenuOption[] = [
    { label: 'navBar.users', path: '/admin/users' },
    { label: 'navBar.albums', path: '/admin/albums' },
    { label: 'navBar.photos', path: '/admin/photos' },
    { label: 'navBar.orders', path: '/admin/orders' },
    { label: 'navBar.discounts', path: '/admin/discounts' },
    { label: 'navBar.announcements', path: '/admin/announcements' },
    { label: 'navBar.statistics', path: '/admin/statistics' },
];

export const CLIENT_MENU_OPTIONS: MenuOption[] = [
    { label: 'navBar.myOrders', path: '/orders' },
    { label: 'navBar.favorites', path: '/favorites' },
];

// Grace period for the pointer to cross the gap between a nav button and its submenu.
export const NAV_MENU_CLOSE_DELAY_MS = 150;

// ── Cart and orders ───────────────────────────────────────────────────────────────────────────

export const MAX_QUANTITY = 99;

/** Also in backend/apps/orders/pricing.py, for the emails. */
export const CURRENCY_SYMBOL = '$';

export const CART_STORAGE_KEY = 'cart';

// Grey and without underline, lighter on hover.
export const CART_LINK_CLASS = 'inline-flex items-center whitespace-nowrap text-sm text-gray-600 transition-colors hover:text-gray-400';

/** In the order they are listed and stacked. The colors stay distinct for color-blind people. */
export const ORDER_STATUSES: { value: OrderStatus; color: string }[] = [
    { value: 'completed', color: '#00b894' },
    { value: 'pending', color: '#f2a600' },
    { value: 'cancelled', color: '#ec4647' },
];

// ── Carousels ─────────────────────────────────────────────────────────────────────────────────

/**
 * The arrows of every carousel: Swiper's own, in white with a dark shadow so that they show on any photo,
 * at the left and right edges.
 */
export const SWIPER_ARROWS_CLASS =
    '[--swiper-navigation-color:white] [--swiper-navigation-sides-offset:4px] [&_.swiper-navigation-icon]:drop-shadow-[0_0_3px_black]';

// ── Photos ────────────────────────────────────────────────────────────────────────────────────

export const MAX_FEATURED_PHOTOS = 10;

// Covers the whole photo, below the buttons in the corner.
export const PHOTO_COVER_CLASS = 'absolute inset-0 size-full rounded-lg -outline-offset-4 outline-white focus-visible:outline-3';

// ── Admin ─────────────────────────────────────────────────────────────────────────────────────

export const EVENTS = ['wedding', 'birthday', 'family'];

export const ROLES = ['admin', 'editor', 'user'];

/**
 * Columns of the photo form: one on phones; on tablets name, author and album, then featured;
 * on wider screens all four in a row, with featured only as wide as it needs. The image takes a row of its own.
 */
export const PHOTO_FORM_GRID = 'md:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto]';

export const DEFAULT_FORM_GRID = 'sm:grid-cols-2 md:grid-cols-3';

/** One field per row, at full width, so that long texts fit. */
export const SINGLE_COLUMN_FORM_GRID = 'grid-cols-1';

/** The texts of the data grids themselves (toolbar, pagination, menus), in the chosen language. */
export const DATA_GRID_LOCALE_TEXTS: Record<string, Partial<GridLocaleText>> = {
    es: esES.components.MuiDataGrid.defaultProps.localeText,
};

export const NO_ORDER_FILTERS = { number: '', first_name: '', last_name: '', email: '' };

// Each label is a translation key.
export const ORDER_FILTER_FIELDS: { name: keyof typeof NO_ORDER_FILTERS; label: string; placeholder?: string }[] = [
    { name: 'number', label: 'adminOrdersPage.orderNumber', placeholder: 'ORD-1' },
    { name: 'first_name', label: 'adminOrdersPage.name' },
    { name: 'last_name', label: 'adminOrdersPage.lastName' },
    { name: 'email', label: 'adminOrdersPage.email' },
];

export const STATS_LINE_COLOR = '#1976d2';

/** Photos sold that fill the whole bar. */
export const STATS_MAX_SOLD = 100;

export const STATS_CHART_HEIGHT = 300;

export const COMPACT_NUMBER_FORMAT = new Intl.NumberFormat('en', { notation: 'compact' });

// ── Discount codes ────────────────────────────────────────────────────────────────────────────

/** Also MAX_NEW_CODES in backend/apps/discounts/serializers.py, which rejects more. */
export const MAX_NEW_CODES = 50;

/** Also MAX_EMAIL_MESSAGE_LENGTH in backend/apps/discounts/serializers.py. */
export const MAX_EMAIL_MESSAGE_LENGTH = 2000;

export const NO_DISCOUNT_FILTERS = { code: '', status: '', username: '', percentage: '', order: '' };

export const DISCOUNT_STATUSES: { value: 'unused' | 'used'; color: string }[] = [
    { value: 'unused', color: '#00b894' },
    { value: 'used', color: '#9aa0a6' },
];

// ── Pages ─────────────────────────────────────────────────────────────────────────────────────

export const REGISTER_API_FIELDS = ['username', 'email', 'password'];

// SAMPLE DATA: replace with the photographer's real photo, and the story in src/locale, before publishing.
export const ABOUT_ME_PHOTO_URL = 'https://picsum.photos/id/125/1200/800.jpg';

// Each step has a title and a text in src/locale, under experiencesPage.
export const EXPERIENCE_STEPS = [
    { Icon: WavingHandIcon, key: 'arrive' },
    { Icon: CameraAltIcon, key: 'enjoy' },
    { Icon: CollectionsIcon, key: 'relive' },
];

// SAMPLE DATA: replace with real reviews and the real rating before publishing.
// The client and text of each review are in src/locale, under testimonialsPage.reviews.
// The photo of each one comes from an existing album.
export const TESTIMONIALS_RATING = '4.8/5';


// SAMPLE DATA: replace with the photographer's real contact details before publishing.
export const CONTACT_PHONE = '+1 555 012 3456';
export const CONTACT_EMAIL = 'hello@example.com';
export const CONTACT_ADDRESS = '123 Sample Street, Springfield';


// ── Chatbot ───────────────────────────────────────────────────────────────────────────────────

/** Also MAX_MESSAGES and MAX_MESSAGE_LENGTH in backend/apps/chat/serializers.py, which reject more. */
export const CHAT_MAX_MESSAGES = 20;
export const CHAT_MAX_MESSAGE_LENGTH = 1000;

/** Hours (0-23) at which the greeting changes from day to afternoon, and to night. */
export const CHAT_AFTERNOON_HOUR = 12;
export const CHAT_NIGHT_HOUR = 19;

// ── Announcements ─────────────────────────────────────────────────────────────────────────────

/** How long each announcement is shown. Admins write them in /admin/announcements. */
export const ANNOUNCEMENT_INTERVAL_MS = 5_000;

/** How long an announcement takes to leave and to come in. */
export const ANNOUNCEMENT_TRANSITION_MS = 400;

export const ANNOUNCEMENT_URL = '/api/announcements/';

/** Also Announcement.Type in backend/apps/discounts/models.py. */
export const ANNOUNCEMENT_TYPES: AnnouncementType[] = ['discounts', 'info', 'partnership'];

/** Also the length of Announcement.text in backend/apps/discounts/models.py. */
export const MAX_ANNOUNCEMENT_LENGTH = 200;

export const NO_ANNOUNCEMENT_FILTERS = { type: '', status: '' };

/** The languages of the preview in the announcement form. */
export const PREVIEW_LANGUAGES = [{ code: 'en', label: 'ENG' }, { code: 'es', label: 'ESP' }];

/** In sessionStorage: once closed, the bar stays away until the browser is closed. */
export const ANNOUNCEMENT_DISMISSED_KEY = 'announcements_dismissed';

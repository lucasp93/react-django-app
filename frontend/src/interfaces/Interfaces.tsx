import type { ReactNode } from 'react';
import type { TextFieldProps } from '@mui/material/TextField';
import type { GridColDef } from '@mui/x-data-grid';
import type { TFunction } from 'i18next';

// Shared types of the app, used by the components, pages and tests.

// ── Data from the API ────────────────────────────────────────────────────────────────────────

export interface Photo {
    id?: number | string;
    album?: number | string;
    name: string;
    author: string;
    /** Shown in the carousel of the home page. */
    featured: boolean;
    /** The picture of its album. */
    cover: boolean;
    url: string;
    /** Whether the logged-in user marked it as favorite. */
    is_favorite?: boolean;
}

export interface Album {
    id?: number | string;
    name: string;
    event: string;
    author: string;
}

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface User {
    id?: number | string;
    username: string;
    role: string;
    email: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
}

export type Orientation = 'portrait' | 'landscape';

export interface OrderItem {
    id: number;
    photo: number | null;
    photo_name: string;
    photo_url: string;
    size: string;
    /** Empty or missing in orders placed before it was asked. */
    orientation?: Orientation | '';
    unit_price: string;
    quantity: number;
    subtotal: string;
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled';

export interface Order {
    id: number;
    /** Such as ORD-12. */
    number: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    status: OrderStatus;
    /** The price of the photos, before the discount. */
    subtotal: string;
    /** The code used, or empty. */
    discount_code: string;
    discount_percent: number;
    discount_amount: string;
    /** What is paid, with the discount taken off. */
    total: string;
    created_at: string;
    items: OrderItem[];
}

export type DiscountStatus = 'unused' | 'used';

export interface DiscountCode {
    id: number;
    code: string;
    status: DiscountStatus;
    /** Of the latest use. Empty for a guest, or when it was never used. */
    username: string | null;
    /** Of the account, or the one written in a guest's order. */
    email: string | null;
    percentage: number;
    /** Such as ORD-12: the latest use. */
    order: string | null;
    order_id: number | null;
    max_uses: number;
    uses_left: number;
    /** The last day it works, such as 2026-12-31. Null if it never expires. */
    expires_on: string | null;
    created_at: string;
}

/** A user that codes can be emailed to. */
export interface Recipient {
    id: number;
    username: string;
    email: string;
}

export interface SendCodesResult {
    sent: number;
    /** Usernames whose email could not be sent. */
    failed: string[];
}

/** A code checked in the checkout. */
export interface AppliedDiscount {
    code: string;
    percentage: number;
}

export type AnnouncementType = 'discounts' | 'info' | 'partnership';

export interface Announcement {
    id: number;
    type: AnnouncementType;
    /** In English. */
    text: string;
    /** In Spanish. Empty shows the English text. */
    translation: string;
    /** Whether the bar shows it. */
    enabled: boolean;
}

export interface FormProps {
    action: 'create' | 'edit';
}

// ── Languages ──────────────────────────────────────────────────────────────────────────────────

/** A language the app offers, as listed in project.inlang/settings.json. */
export interface Language {
    code: string;
    label: string;
    name: string;
}

/** The `t` of useTranslation(), for code outside the components that builds translated texts. */
export type Translate = TFunction;

// ── Navigation ─────────────────────────────────────────────────────────────────────────────────

/** An option of the user menu. Its label is a translation key. */
export interface MenuOption {
    /** Shown as it is, instead of translating `label`. */
    text?: string;
    label: string;
    path: string;
}

/** A link of the header, with its submenu. Its label is a translation key. */
export interface NavPage extends MenuOption {
    items?: MenuOption[];
}

// ── Authentication ────────────────────────────────────────────────────────────────────────────

export interface AuthContextValue {
    user: User | null;
    /** True while a stored token is being checked against the backend. */
    loading: boolean;
    isAdmin: boolean;
    login: (identifier: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    /** Reloads the user's data after something else changed it. */
    refreshUser: () => Promise<void>;
}

// ── Cart ──────────────────────────────────────────────────────────────────────────────────────

export interface CartItem {
    photoId: number;
    name: string;
    url: string;
    size: string;
    /** Missing in carts saved before it was asked. */
    orientation?: Orientation;
    quantity: number;
}

export interface CartContextValue {
    items: CartItem[];
    /** Price of each print size, or null until loaded from the backend. */
    prices: Map<string, number> | null;
    pricesError: string;
    /** Number of photos, counting quantities. */
    count: number;
    total: number;
    addPhoto: (photo: Photo, size: string, orientation?: Orientation) => void;
    /** Zero removes the item. */
    setQuantity: (item: CartItem, quantity: number) => void;
    removePhotos: (photoIds: number[]) => void;
    clear: () => void;
}

export type PlacedOrder = Order & { email_sent: boolean };

export interface FinishOrderDialogProps {
    /** The code applied in the checkout, which the order uses up. */
    discountCode?: string;
    /** The server refused the code: the checkout stops showing it. */
    onDiscountRejected?: () => void;
    onClose: () => void;
    onPlaced: (order: PlacedOrder) => void;
}

// ── Admin forms and tables ────────────────────────────────────────────────────────────────────

/** A File is a photo chosen from the device, still to be uploaded. */
export type FieldValues = Record<string, string | boolean | File>;

export interface FieldOption {
    value: string;
    label: string;
}

export interface FieldConfig {
    /** Field name in the API. */
    name: string;
    label: string;
    /** An image is a web address or a file of the device, which the user chooses. */
    type?: 'text' | 'email' | 'url' | 'password' | 'select' | 'checkbox' | 'image';
    required?: boolean;
    options?: FieldOption[];
}

export interface ResourceItem {
    id: number | string;
    [field: string]: unknown;
}

export interface ResourceFormProps {
    title: string;
    /** Collection URL, such as /api/albums/. */
    endpoint: string;
    fields: FieldConfig[];
    /** The record being edited. Without it, saving creates a new record. */
    item?: ResourceItem | null;
    /** Starting values for a new record. */
    initialValues?: FieldValues;
    /** Fields shown but not editable, such as the album when adding to one. */
    lockedFields?: string[];
    /** The message shown below the Save button; the parent owns it so that other actions can use it too. */
    error: string;
    onError: (message: string) => void;
    onSaved: () => void;
    onCancel?: () => void;
    onDelete?: () => void;
    /** Grid columns of the fields, to replace the default ones. */
    gridClassName?: string;
    /** Centers the Save and Cancel buttons, as in the pages that only create. */
    centeredActions?: boolean;
}

/** A yes/no field that can be changed in the list, without opening the form. */
export interface ResourceToggle {
    field: string;
    /** For a value that can only be moved to another record, such as the cover of an album. */
    lockedWhenOn?: boolean;
}

export interface AdminResourcePageProps {
    toggles?: ResourceToggle[];
    /** Plural heading, such as "Albums". */
    title: string;
    /** Singular name used in the form and in messages, such as "album". */
    noun: string;
    /** The translation context for the grammatical gender of the noun, such as "female" in Spanish. */
    nounGender?: string;
    endpoint: string;
    fields: FieldConfig[];
    columns: GridColDef[];
    /** Extra text for the delete confirmation. */
    deleteWarning?: string;
    /** An error from loading data the page depends on. */
    loadError?: string;
    /** Grid columns of the form fields, to replace the default ones. */
    formGridClassName?: string;
}

export type ImageSource = 'url' | 'device';

export interface ImageSourceFieldProps {
    label: string;
    /** A web address, the storage path of an uploaded file, or a new file to upload. */
    value: string | File;
    /** The value saved before, to bring back when going back to its source. */
    initialValue: string;
    required?: boolean;
    disabled?: boolean;
    onChange: (value: string | File) => void;
}

// ── Components ────────────────────────────────────────────────────────────────────────────────

export interface AppFooterProps {
    name: string;
}

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'label' | 'slotProps'> & { label: string };

export interface PhotoGalleryItemProps {
    imageUrl: string;
    name: string;
    /** Tall photo instead of a wide one. */
    portrait?: boolean;
    /** Makes the photo a link to its album. */
    albumPath?: string;
    /** Called when the photo is clicked, to show it larger. */
    onMaximize?: () => void;
    /** Shows a heart button instead of the social media icons. */
    favorite?: {
        active: boolean;
        disabled: boolean;
        onToggle: () => void;
    };
    /** Shows a bag button to order the photo. */
    onAddToCart?: () => void;
    /** Shown below the name, over the photo. */
    author?: string;
    /** The choice of the album cover, for admins. */
    cover?: { active: boolean; disabled: boolean; onToggle: () => void };
}

export interface PhotoGridProps {
    /** API URL returning the photos to show. */
    endpoint: string;
    emptyMessage: string;
    /** Drop a photo from the grid once it is no longer a favorite. */
    favoritesOnly?: boolean;
    /** Lets an admin choose the cover of the album. */
    canSetCover?: boolean;
    /** Content above the photos. */
    header?: ReactNode;
}

export interface OrdersTableProps {
    orders: Order[];
    loading: boolean;
    emptyMessage: string;
    /** Adds the columns that tell who placed each order. */
    showClient?: boolean;
    /** Adds the toolbar, with the CSV download. */
    showToolbar?: boolean;
    /** Makes the status editable. */
    onStatusChange?: (order: Order, status: OrderStatus) => void;
}

// ── Pages ─────────────────────────────────────────────────────────────────────────────────────

/** A review of the testimonials page, from src/locale. */
export interface TestimonialReview {
    client: string;
    text: string;
}

/** A photo saved in the database, with the album it belongs to, to show behind a review. */
export interface TestimonialCover {
    album: Album;
    photo: Photo;
}

export type RegisterFieldErrors = Record<string, string[]>;

export type ResetPasswordFieldErrors = { form?: string; password?: string; confirmPassword?: string };

/** Empty for all of them. A month always has a year. */
export interface StatisticsPeriod {
    /** Such as 2026. */
    year: string;
    /** Two digits, such as 01. */
    month: string;
}

export type TimelinePoint = Record<OrderStatus, number> & {
    /** First day of the month, or the day itself, such as 2026-12-01. */
    date: string;
    sales: string;
};

export interface Statistics {
    /** The ones with orders, such as 2026-12, oldest first. */
    months: string[];
    statuses: Record<OrderStatus, number>;
    sales: string;
    customers: number;
    average_sale: string;
    timeline: TimelinePoint[];
    top_photos: { name: string; sold: number }[];
}

export interface TimelineChartProps {
    label: string;
    /** Already formatted. */
    dates: string[];
    /** Null for the dates that have not come yet. */
    values: (number | null)[];
    formatValue: (value: number) => string;
    formatTick: (value: number) => string;
    /** Smallest distance between the values on the axis. */
    minStep?: number;
}

export interface PeriodFilterProps {
    months: Statistics['months'];
    value: StatisticsPeriod;
    onChange: (period: StatisticsPeriod) => void;
}

export interface LabeledOption {
    /** What is saved in albums or users. */
    value: string;
    labels: { en: string; es: string };
}

/** The values that admins change in /admin/settings, as GET /api/settings/ sends them. */
export interface AppSettings {
    max_new_codes: number;
    currency_symbol: string;
    order_statuses: { value: OrderStatus; color: string }[];
    max_quantity: number;
    max_featured_photos: number;
    album_types: LabeledOption[];
    roles: LabeledOption[];
    about_me_photo_url: string;
    contact_phone: string;
    contact_email: string;
    contact_address: string;
    instagram_url: string;
    twitter_url: string;
    linkedin_url: string;
}

/** How many albums have each type, and how many users each role. */
export interface SettingsUsage {
    album_types: Record<string, number>;
    roles: Record<string, number>;
}

export type SettingsTab = 'orders' | 'albums' | 'users' | 'contact';

export interface OptionsEditorProps {
    title: string;
    help: string;
    options: LabeledOption[];
    /** Values that cannot be removed. */
    fixed?: string[];
    /** The values in the database: their identifier cannot change. */
    saved: string[];
    /** How many records use each value. A used one cannot be removed. */
    used: Record<string, number>;
    /** Removes one that is in the database. */
    onRemove: (value: string) => void;
    onChange: (options: LabeledOption[]) => void;
}

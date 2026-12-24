/**
 * The settings that admins change in /admin/settings, as saved in the backend. A store outside React,
 * so that plain functions, such as formatPrice, can read them too.
 *
 * Until they are loaded, or if that fails, they have the values of app.constant.ts.
 */
import { useSyncExternalStore } from 'react';
import en from '../locale/en/translation.json';
import es from '../locale/es/translation.json';
import i18n from '../i18n';
import {
    ABOUT_ME_PHOTO_URL, CONTACT_ADDRESS, CONTACT_EMAIL, CONTACT_PHONE, CURRENCY_SYMBOL, EVENTS,
    INSTAGRAM_URL, LINKEDIN_URL, TWITTER_URL, MAX_FEATURED_PHOTOS, MAX_NEW_CODES, MAX_QUANTITY, ORDER_STATUSES, ROLES, SETTINGS_URL,
} from '../constants/app.constant';
import type { AppSettings, LabeledOption } from '../interfaces/Interfaces';

type Names = Record<string, string>;

const options = (values: string[], english: Names, spanish: Names): LabeledOption[] =>
    values.map((value) => ({ value, labels: { en: english[value], es: spanish[value] } }));

export const DEFAULT_SETTINGS: AppSettings = {
    max_new_codes: MAX_NEW_CODES,
    currency_symbol: CURRENCY_SYMBOL,
    order_statuses: ORDER_STATUSES,
    max_quantity: MAX_QUANTITY,
    max_featured_photos: MAX_FEATURED_PHOTOS,
    album_types: options(EVENTS, en.events, es.events),
    roles: options(ROLES, en.resources.roles, es.resources.roles),
    about_me_photo_url: ABOUT_ME_PHOTO_URL,
    contact_phone: CONTACT_PHONE,
    contact_email: CONTACT_EMAIL,
    contact_address: CONTACT_ADDRESS,
    instagram_url: INSTAGRAM_URL,
    twitter_url: TWITTER_URL,
    linkedin_url: LINKEDIN_URL,
};

let current = DEFAULT_SETTINGS;
const listeners = new Set<() => void>();

export const getSettings = () => current;

export function setSettings(settings: AppSettings) {
    current = settings;
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
}

/** The settings, rendering again when they change. */
export const useSettings = () => useSyncExternalStore(subscribe, getSettings);

export async function loadSettings() {
    try {
        const response = await fetch(SETTINGS_URL);
        const data = response.ok ? await response.json() : null;
        if (data && Array.isArray(data.album_types)) setSettings(data);
    } catch {
        // The website works with the values it has.
    }
}

/** The name of an album type or role in the chosen language, or the value itself if it is not listed. */
export function optionLabel(list: LabeledOption[], value: string) {
    const labels = list.find((option) => option.value === value)?.labels;
    return labels?.[i18n.resolvedLanguage as keyof typeof labels] ?? labels?.en ?? value;
}

export const albumTypeLabel = (value: string) => optionLabel(current.album_types, value);

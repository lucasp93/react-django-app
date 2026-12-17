import i18n from '../i18n';
import { SESSION_EXPIRED_EVENT, TOKEN_KEY } from '../constants/app.constant';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

/** fetch() that sends the session token. Use it for every call that depends on the user. */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
    const token = getToken();
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Token ${token}`);

    const response = await fetch(input, { ...init, headers });

    // Not if another login replaced the token meanwhile: the new session is still valid.
    if (response.status === 401 && token && token === getToken()) {
        clearToken();
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return response;
}

/** Flattens a DRF error body into one displayable message, naming each field. */
export function errorMessage(data: unknown, fallback = i18n.t('common.genericError')): string {
    if (!data || typeof data !== 'object') return fallback;
    const messages = Object.entries(data).flatMap(([field, value]) => {
        const texts = [value].flat().filter((text) => typeof text === 'string');
        if (field === 'detail' || field === 'non_field_errors') return texts;
        const label = field.charAt(0).toUpperCase() + field.slice(1).replace(/_/g, ' ');
        return texts.map((text) => `${label}: ${text}`);
    });
    return messages.length ? messages.join(' ') : fallback;
}

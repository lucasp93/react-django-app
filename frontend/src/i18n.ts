import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import settings from '../project.inlang/settings.json';
import en from './locale/en/translation.json';
import es from './locale/es/translation.json';
import { Language } from './interfaces/Interfaces';
import { LANGUAGES } from './constants/app.constant';

const resources = { en: { [settings.namespace]: en }, es: { [settings.namespace]: es } };

const isSupported = (code: string | null): code is string => LANGUAGES.some((language) => language.code === code);

/** The language chosen before, kept in the browser. Storage can be blocked. */
function storedLanguage() {
    try {
        const code = localStorage.getItem(settings.storageKey);
        return isSupported(code) ? code : settings.defaultLanguage;
    } catch {
        return settings.defaultLanguage;
    }
}

i18n.on('languageChanged', (code) => {
    document.documentElement.lang = code;
    try {
        localStorage.setItem(settings.storageKey, code);
    } catch {
        // Storage is blocked: the language lasts until the page is closed.
    }
});

i18n.use(initReactI18next).init({
    resources,
    lng: storedLanguage(),
    fallbackLng: settings.fallbackLanguage,
    supportedLngs: LANGUAGES.map(({ code }) => code),
    defaultNS: settings.namespace,
    ns: [settings.namespace],
    // React already escapes what it renders.
    interpolation: { escapeValue: false },
    // The resources are bundled, so they are ready on the first render.
    initAsync: false,
});

/** The language in use, as listed in project.inlang/settings.json. */
export const currentLanguage = (): Language =>
    LANGUAGES.find(({ code }) => code === i18n.resolvedLanguage) ?? LANGUAGES[0];

export default i18n;

import { Announcement } from '../interfaces/Interfaces';

/** The text for a language: the translation in Spanish, if there is one, and the main text otherwise. */
export const announcementText = ({ text, translation }: Pick<Announcement, 'text' | 'translation'>, language?: string) =>
    language === 'es' && translation.trim() ? translation : text;

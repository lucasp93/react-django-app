import type { TFunction } from 'i18next';
import { EXPERIENCE_STEPS, TESTIMONIALS_RATING } from '../constants/app.constant';
import { albumTypeLabel, getSettings } from '../settings/settingsStore';
import type { Album, TestimonialReview } from '../interfaces/Interfaces';

/** The suggestions shown below the first message of the chat, with their translation keys. */
export const CHAT_SUGGESTIONS = ['contact', 'aboutMe', 'experiences', 'testimonials', 'portfolio'] as const;

export type ChatSuggestion = (typeof CHAT_SUGGESTIONS)[number];

/** Keeps a name from being read as Markdown formatting, or from breaking a link. */
export const escapeMarkdown = (text: string) => text.replace(/([\\`*_{}[\]()#+!|<>~])/g, '\\$1');

/** The first sentence of a text. */
const firstSentence = (text: string) => text.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? text;

async function portfolio(t: TFunction) {
    let albums: Album[] = [];
    try {
        const response = await fetch('/api/albums/');
        const data = response.ok ? await response.json() : [];
        if (Array.isArray(data)) albums = data;
    } catch {
        // The events are listed without their albums.
    }
    const events = getSettings().album_types.map(({ value: event }) => {
        const own = albums.filter((album) => album.event === event);
        const list = own.map((album) => `  - [${escapeMarkdown(album.name)}](/albums/${album.id})`).join('\n');
        return `- **[${escapeMarkdown(albumTypeLabel(event))}](/portfolio/${event})**${list ? `\n${list}` : ''}`;
    });
    return t('chatBot.answers.portfolio', { events: events.join('\n') });
}

/** The answer to a suggestion: the site's own texts and links, so it needs no AI and is always in the chosen language. */
export async function answerSuggestion(suggestion: ChatSuggestion, t: TFunction): Promise<string> {
    switch (suggestion) {
        case 'contact': {
            const { contact_phone: phone, contact_email: email, contact_address: address } = getSettings();
            return t('chatBot.answers.contact', { phone, email, address });
        }
        case 'aboutMe':
            return t('chatBot.answers.aboutMe');
        case 'experiences': {
            const steps = EXPERIENCE_STEPS.map(({ key }, index) =>
                `${index + 1}. **${t(`experiencesPage.${key}.title`)}:** ${firstSentence(t(`experiencesPage.${key}.text`))}`,
            );
            return t('chatBot.answers.experiences', { steps: steps.join('\n') });
        }
        case 'testimonials': {
            const reviews = Object.values(t('testimonialsPage.reviews', { returnObjects: true }) as Record<string, TestimonialReview>);
            const review = reviews[Math.floor(Math.random() * reviews.length)];
            return t('chatBot.answers.testimonials', { text: review.text, client: review.client, rating: TESTIMONIALS_RATING });
        }
        case 'portfolio':
            return portfolio(t);
    }
}

import { CHAT_AFTERNOON_HOUR, CHAT_NIGHT_HOUR } from '../constants/app.constant';

/** The translation key of the greeting for an hour of the day. */
export function greetingKey(hour: number) {
    if (hour < CHAT_AFTERNOON_HOUR) return 'chatBot.greetingDay';
    return hour < CHAT_NIGHT_HOUR ? 'chatBot.greetingAfternoon' : 'chatBot.greetingNight';
}

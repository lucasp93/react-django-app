import settings from '../../project.inlang/settings.json';
import en from './en/translation.json';
import es from './es/translation.json';

/** Every key, as a path such as loginPage.title. Plural and gender forms count as their base key. */
function keysOf(value: object, prefix = ''): string[] {
    return Object.entries(value).flatMap(([key, child]) =>
        typeof child === 'object'
            ? keysOf(child, `${prefix}${key}.`)
            : [`${prefix}${key.replace(/_(one|many|other|female)$/, '')}`]);
}

const unique = (keys: string[]) => [...new Set(keys)].sort();

it('has a translation file for each language in the settings', () => {
    expect(settings.languages.map(({ code }) => code)).toEqual(['en', 'es']);
    expect(settings.defaultLanguage).toBe('en');
});

it('has the same keys in English and Spanish', () => {
    expect(unique(keysOf(es))).toEqual(unique(keysOf(en)));
});

it('has no empty texts, except the grammatical genders', () => {
    for (const [language, texts] of [['en', en], ['es', es]] as const) {
        const empty = keysOf(texts).filter((key) => !key.endsWith('.nounGender') &&
            key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], texts) === '');
        expect([language, empty]).toEqual([language, []]);
    }
});

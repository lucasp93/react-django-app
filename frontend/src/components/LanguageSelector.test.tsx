import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import LanguageSelector from './LanguageSelector';

function Greeting() {
    const { t } = useTranslation();
    return <p>{t('cartButton.title')}</p>;
}

const renderSelector = () => {
    const user = userEvent.setup();
    render(<><LanguageSelector /><Greeting /></>);
    return user;
};

/** Opens the menu by its current name, which is in the current language. */
async function chooseLanguage(user: ReturnType<typeof userEvent.setup>, button: string, option: string) {
    await user.click(screen.getByRole('button', { name: button }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: option }));
}

it('starts in English', () => {
    renderSelector();
    expect(screen.getByRole('button', { name: 'Language: English' })).toHaveTextContent('EN');
    expect(screen.getByText('Your cart')).toBeVisible();
});

it('lists English and Spanish, marking the current one', async () => {
    const user = renderSelector();
    await user.click(screen.getByRole('button', { name: 'Language: English' }));
    const menu = within(await screen.findByRole('menu'));
    expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['English (EN)', 'Español (ES)']);
    expect(menu.getByRole('menuitem', { name: 'English (EN)' })).toHaveClass('Mui-selected');
});

it('translates the app to Spanish, and back to English', async () => {
    const user = renderSelector();
    await chooseLanguage(user, 'Language: English', 'Español (ES)');
    expect(await screen.findByText('Tu carrito')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Idioma: Español' })).toHaveTextContent('ES');
    expect(document.documentElement.lang).toBe('es');

    await chooseLanguage(user, 'Idioma: Español', 'English (EN)');
    expect(await screen.findByText('Your cart')).toBeVisible();
    expect(document.documentElement.lang).toBe('en');
});

it('remembers the choice in the browser', async () => {
    const user = renderSelector();
    await chooseLanguage(user, 'Language: English', 'Español (ES)');
    expect(localStorage.getItem('language')).toBe('es');
    expect(i18n.resolvedLanguage).toBe('es');
});

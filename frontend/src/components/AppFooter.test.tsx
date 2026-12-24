import { render, screen } from '@testing-library/react';
import { DEFAULT_SETTINGS, setSettings } from '../settings/settingsStore';
import AppFooter from './AppFooter';

it('shows the name and the current year', () => {
    render(<AppFooter name="My Studio" />);
    expect(screen.getByRole('contentinfo')).toHaveTextContent(`©${new Date().getFullYear()} My Studio | All Rights Reserved`);
});

it.each([
    ['Instagram', 'https://www.instagram.com'],
    ['Twitter', 'https://www.twitter.com'],
    ['LinkedIn', 'https://www.linkedin.com'],
])('links to %s safely in a new tab', (name, url) => {
    render(<AppFooter name="My Studio" />);
    const link = screen.getByRole('link', { name });
    expect(link).toHaveAttribute('href', url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

it('uses the links of the settings, leaving out the empty ones', () => {
    setSettings({ ...DEFAULT_SETTINGS, instagram_url: 'https://instagram.com/me', twitter_url: '' });
    render(<AppFooter name="My Studio" />);
    expect(screen.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://instagram.com/me');
    expect(screen.queryByRole('link', { name: 'Twitter' })).not.toBeInTheDocument();
});

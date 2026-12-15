import { render, screen } from '@testing-library/react';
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

import { render, screen } from '@testing-library/react';
import AboutMe from './AboutMe';

it('shows the photographer and their story', () => {
    render(<AboutMe />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('About Me');
    expect(screen.getByRole('img', { name: 'The photographer' })).toHaveAttribute('src', expect.stringMatching(/^https:\/\//));
    expect(screen.getAllByRole('paragraph').length).toBeGreaterThan(0);
});

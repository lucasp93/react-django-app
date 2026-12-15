import { render, screen } from '@testing-library/react';
import Portfolio from './Portfolio';

// A placeholder that no route uses.
it('renders', () => {
    render(<Portfolio />);
    expect(screen.getByText('Portfolio')).toBeVisible();
});

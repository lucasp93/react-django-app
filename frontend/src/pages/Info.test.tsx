import { render, screen } from '@testing-library/react';
import Info from './Info';

// A placeholder that no route uses.
it('renders', () => {
    render(<Info />);
    expect(screen.getByText('Portfolio')).toBeVisible();
});

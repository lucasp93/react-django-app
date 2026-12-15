import { render, screen } from '@testing-library/react';
import CardGrid from './CardGrid';

it('puts the cards directly in the grid, in order', () => {
    const { container } = render(<CardGrid><p>One</p><p>Two</p><p>Three</p></CardGrid>);
    const grid = container.firstElementChild!;
    // The widths apply to the direct children.
    expect([...grid.children].map((child) => child.textContent)).toEqual(['One', 'Two', 'Three']);
    expect(screen.getByText('One').parentElement).toBe(grid);
});

it('can be empty', () => {
    const { container } = render(<CardGrid>{[]}</CardGrid>);
    expect(container.firstElementChild).toBeEmptyDOMElement();
});

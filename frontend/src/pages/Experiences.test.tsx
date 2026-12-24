import { render, screen } from '@testing-library/react';
import Experiences from './Experiences';

it('explains the session, step by step', () => {
    render(<Experiences />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Experience');
    const steps = screen.getAllByRole('heading', { level: 2 });
    expect(steps.map((step) => step.textContent)).toEqual(['Arrive and settle in', 'Enjoy the session', 'Relive the day']);
    for (const step of steps) expect(step.nextElementSibling).not.toBeEmptyDOMElement();
});

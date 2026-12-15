import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Testimonials from './Testimonials';

it('shows the rating', () => {
    render(<Testimonials />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Testimonials');
    expect(screen.getByText(/^\d\.\d\/5$/)).toBeVisible();
});

it('shows each review with its client and session', () => {
    render(<Testimonials />);
    const reviews = screen.getAllByRole('figure');
    expect(reviews).toHaveLength(3);
    for (const review of reviews) {
        expect(review.querySelector('blockquote')).not.toBeEmptyDOMElement();
        expect(review.querySelector('figcaption')).toHaveTextContent(/.+ · (Wedding|Birthday|Family)/);
    }
});

it('moves with the arrows', async () => {
    const { container } = render(<Testimonials />);
    const active = () => container.querySelector('.swiper-slide-active')?.textContent;
    const first = active();
    expect(first).toBeTruthy();
    await userEvent.click(container.querySelector('.swiper-button-next')!);
    expect(active()).not.toBe(first);
});

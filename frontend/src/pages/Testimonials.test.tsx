import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, networkError, requests } from '../../test/api';
import { makeAlbum, makePhoto } from '../../test/fixtures';
import { SWIPER_ARROWS_CLASS } from '../constants/app.constant';
import Testimonials from './Testimonials';

// A wedding album with a featured photo, a birthday album without photos before one with,
// and no family album.
const ALBUMS = [
    makeAlbum({ id: 1, event: 'wedding' }),
    makeAlbum({ id: 2, event: 'birthday' }),
    makeAlbum({ id: 3, event: 'birthday' }),
];
const PHOTOS = [
    makePhoto({ id: 10, album: 1, url: 'https://example.com/beach.jpg' }),
    makePhoto({ id: 11, album: 1, featured: true, url: 'https://example.com/vows.jpg' }),
    makePhoto({ id: 12, album: 3, url: 'https://example.com/cake.jpg' }),
];

beforeEach(() => mockApi({ 'GET /api/albums/': ALBUMS, 'GET /api/photos/': PHOTOS }));

/** Waits for the photos, which come after the reviews. */
async function renderPage() {
    const view = render(<Testimonials />);
    await screen.findAllByRole('img', { name: /^Photo of the session of / });
    return view;
}

const reviewOf = (client: string) => screen.getAllByRole('figure').find((figure) => figure.textContent?.includes(client))!;

it('shows the rating below the reviews, highlighted', async () => {
    const { container } = await renderPage();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Testimonials');
    const rating = screen.getByText(/^\d\.\d\/5$/).parentElement!;
    const carousel = container.querySelector('.swiper')!;
    expect(carousel.compareDocumentPosition(rating) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(rating).toHaveClass('bg-neutral-600', 'text-white', 'shadow-md', 'rounded-lg');
});

it('shows each review, with the event of the album its photo is from', async () => {
    await renderPage();
    const reviews = screen.getAllByRole('figure');
    expect(reviews).toHaveLength(3);
    for (const review of reviews) expect(review.querySelector('blockquote')).not.toBeEmptyDOMElement();
    expect(reviewOf('Laura').querySelector('figcaption')).toHaveTextContent('Laura & Daniel · Wedding');
    expect(reviewOf('Marta').querySelector('figcaption')).toHaveTextContent('Marta · Birthday');
});

it('takes one photo from an album of each event first', async () => {
    await renderPage();
    // The featured photo of the wedding album.
    expect(within(reviewOf('Laura')).getByRole('img')).toHaveAttribute('src', 'https://example.com/vows.jpg');
    // The first birthday album without photos is skipped.
    expect(within(reviewOf('Marta')).getByRole('img')).toHaveAttribute('src', 'https://example.com/cake.jpg');
    expect(requests()).toHaveLength(2);
});

it('does not make up a photo or an event when there are not enough albums with photos', async () => {
    await renderPage();
    // Only two albums have photos, so the third review has neither.
    const third = reviewOf('Wilson');
    expect(within(third).queryByRole('img')).not.toBeInTheDocument();
    expect(third.querySelector('figcaption')).toHaveTextContent(/^The Wilson family$/);
});

it('fills in with other albums when some event has none', async () => {
    mockApi({
        'GET /api/albums/': [makeAlbum({ id: 1, event: 'wedding' }), makeAlbum({ id: 2, event: 'wedding' }), makeAlbum({ id: 3, event: 'family' })],
        'GET /api/photos/': [
            makePhoto({ id: 10, album: 1, url: 'https://example.com/a.jpg' }),
            makePhoto({ id: 11, album: 2, url: 'https://example.com/b.jpg' }),
            makePhoto({ id: 12, album: 3, url: 'https://example.com/c.jpg' }),
        ],
    });
    await renderPage();
    // One of each event first (wedding, family), then the second wedding album.
    expect(screen.getAllByRole('figure').map((review) => within(review).getByRole('img').getAttribute('src')))
        .toEqual(['https://example.com/a.jpg', 'https://example.com/c.jpg', 'https://example.com/b.jpg']);
    expect(reviewOf('Marta').querySelector('figcaption')).toHaveTextContent('Marta · Family');
});

it('only shows photos saved in the database', async () => {
    await renderPage();
    const saved = PHOTOS.map(({ url }) => url);
    for (const image of screen.getAllByRole('img')) expect(saved).toContain(image.getAttribute('src'));
});

it('shows the text over the photo, in white', async () => {
    await renderPage();
    const review = reviewOf('Laura');
    expect(review).toHaveClass('relative', 'text-white');
    expect(within(review).getByRole('img')).toHaveClass('absolute', 'inset-0', 'object-cover');
    expect(within(review).getByTestId('FormatQuoteIcon')).toBeInTheDocument();
});

it('still shows the reviews if the photos cannot be loaded', async () => {
    mockApi({ 'GET /api/photos/': networkError });
    render(<Testimonials />);
    await waitFor(() => expect(requests()).toHaveLength(2));
    expect(screen.getAllByRole('figure')).toHaveLength(3);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

it('moves with the arrows', async () => {
    const { container } = await renderPage();
    const active = () => container.querySelector('.swiper-slide-active')?.textContent;
    const first = active();
    expect(first).toBeTruthy();
    await userEvent.click(container.querySelector('.swiper-button-next')!);
    expect(active()).not.toBe(first);
});

it('has the same arrows as the home page carousel, without extra styling', async () => {
    const { container } = await renderPage();
    const carousel = container.querySelector('.swiper')!;
    for (const name of SWIPER_ARROWS_CLASS.split(' ')) expect(carousel).toHaveClass(name);
    // Swiper places and centers the arrows by their size: nothing may change it.
    expect(carousel.className).not.toMatch(/swiper-navigation-size|swiper-button-(prev|next)\)?\]:/);
});

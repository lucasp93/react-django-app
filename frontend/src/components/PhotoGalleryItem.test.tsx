import type { ComponentProps } from 'react';
import { screen } from '@testing-library/react';
import { renderApp } from '../../test/render';
import PhotoGalleryItem from './PhotoGalleryItem';

type Props = Partial<ComponentProps<typeof PhotoGalleryItem>>;

const renderItem = (props: Props = {}) =>
    renderApp(<PhotoGalleryItem imageUrl="https://example.com/beach.jpg" name="Beach" {...props} />);

it('shows the photo and its name', () => {
    renderItem();
    expect(screen.getByRole('img', { name: 'Beach' })).toHaveAttribute('src', 'https://example.com/beach.jpg');
    expect(screen.getByText('Beach')).toBeVisible();
});

it('has no actions by default', () => {
    renderItem();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it.each([[undefined, 'aspect-4/3'], [true, 'aspect-3/4']])('portrait=%s uses %s', (portrait, className) => {
    const { container } = renderItem({ portrait });
    expect(container.firstElementChild).toHaveClass(className);
});

it('links to the album', async () => {
    const { user, location } = renderItem({ albumPath: '/albums/4' });
    const link = screen.getByRole('link', { name: 'View the album of Beach' });
    expect(link).toHaveAttribute('draggable', 'false');
    await user.click(link);
    expect(location.path).toBe('/albums/4');
});

it('can be maximized', async () => {
    const onMaximize = jest.fn();
    const { user } = renderItem({ onMaximize });
    await user.click(screen.getByRole('button', { name: 'Maximize Beach' }));
    expect(onMaximize).toHaveBeenCalledTimes(1);
});

it('can be added to the cart without maximizing it', async () => {
    const onAddToCart = jest.fn();
    const onMaximize = jest.fn();
    const { user } = renderItem({ onAddToCart, onMaximize });
    await user.click(screen.getByRole('button', { name: 'Add Beach to cart' }));
    expect(onAddToCart).toHaveBeenCalledTimes(1);
    expect(onMaximize).not.toHaveBeenCalled();
});

describe('favorite button', () => {
    it.each([true, false])('tells whether it is active (%s)', (active) => {
        renderItem({ favorite: { active, disabled: false, onToggle: jest.fn() } });
        const button = screen.getByRole('button', { name: 'Favorite Beach' });
        expect(button).toHaveAttribute('aria-pressed', String(active));
        expect(button.querySelector('svg')).toHaveAttribute('data-testid', active ? 'FavoriteIcon' : 'FavoriteBorderIcon');
    });

    it('toggles', async () => {
        const onToggle = jest.fn();
        const { user } = renderItem({ favorite: { active: false, disabled: false, onToggle } });
        await user.click(screen.getByRole('button', { name: 'Favorite Beach' }));
        expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('can be disabled', () => {
        renderItem({ favorite: { active: false, disabled: true, onToggle: jest.fn() } });
        expect(screen.getByRole('button', { name: 'Favorite Beach' })).toBeDisabled();
    });
});

describe('details', () => {
    it('shows the name and the author over the photo, without hover', () => {
        renderItem({ author: 'Ann' });
        const name = screen.getByText('Beach');
        const author = screen.getByText('Ann');
        expect(name.parentElement).toBe(author.parentElement);
        // Centered at the bottom of the photo, and never hidden until hover.
        expect(name.parentElement).toHaveClass('absolute', 'bottom-0', 'items-center', 'text-center');
        expect(name.parentElement!.className).not.toMatch(/opacity-0/);
    });

    it('shows only the author name, without a label', () => {
        renderItem({ author: 'Ann' });
        expect(screen.queryByText(/Author/)).not.toBeInTheDocument();
    });

    it('can leave out the author', () => {
        renderItem();
        expect(screen.queryByText('Ann')).not.toBeInTheDocument();
    });

    it('keeps the zoom on hover', () => {
        renderItem({ author: 'Ann' });
        expect(screen.getByRole('img', { name: 'Beach' })).toHaveClass('group-hover:scale-105');
    });
});

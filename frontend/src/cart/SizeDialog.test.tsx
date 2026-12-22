import { fireEvent, screen } from '@testing-library/react';
import { makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import SizeDialog from './SizeDialog';
import type { CartContextValue } from '../interfaces/Interfaces';

const photo = makePhoto();

function renderDialog(cart: Partial<CartContextValue> = {}) {
    const onClose = jest.fn();
    return { onClose, ...renderApp(<SizeDialog photo={photo} onClose={onClose} />, { cart }) };
}

it('names the photo', () => {
    renderDialog();
    expect(screen.getByRole('dialog', { name: 'Choose a size for Beach' })).toBeVisible();
});

const sizeButton = (name: RegExp) => screen.getByRole('button', { name });

it('lists every size with its price, with the first chosen', () => {
    renderDialog();
    expect(screen.getAllByRole('button', { name: / in/ })).toHaveLength(2);
    expect(sizeButton(/4 × 6 in\s*\$3\.00/)).toHaveAttribute('aria-pressed', 'true');
    expect(sizeButton(/8 × 10 in\s*\$12\.00/)).toHaveAttribute('aria-pressed', 'false');
});

it('shows the photo', () => {
    renderDialog();
    expect(screen.getByRole('img', { name: 'Beach' })).toHaveAttribute('src', photo.url);
});

it('previews the photo in the shape of the chosen size', async () => {
    const { user } = renderDialog();
    const image = screen.getByRole('img', { name: 'Beach' });
    expect(image).toHaveStyle({ aspectRatio: '4 / 6' });
    await user.click(sizeButton(/8 × 10 in/));
    expect(image).toHaveStyle({ aspectRatio: '8 / 10' });
    expect(screen.getByText('Shape of a 8 × 10 in print. The edges may be cropped.')).toBeVisible();
    expect(screen.getByText('Size compared with 8 × 10 in')).toBeVisible();
});

it('turns the print for a landscape photo', () => {
    renderDialog();
    const image = screen.getByRole('img', { name: 'Beach' });
    Object.defineProperties(image, { naturalWidth: { value: 1200 }, naturalHeight: { value: 800 } });
    fireEvent.load(image);
    expect(image).toHaveStyle({ aspectRatio: '6 / 4' });
});

it('turns the preview and the order with the chosen orientation', async () => {
    const { user, cart } = renderDialog();
    const image = screen.getByRole('img', { name: 'Beach' });
    expect(sizeButton(/Portrait/)).toHaveAttribute('aria-pressed', 'true');
    await user.click(sizeButton(/Landscape/));
    expect(image).toHaveStyle({ aspectRatio: '6 / 4' });
    // The choice stays when the image arrives afterwards.
    Object.defineProperties(image, { naturalWidth: { value: 800 }, naturalHeight: { value: 1200 } });
    fireEvent.load(image);
    expect(image).toHaveStyle({ aspectRatio: '6 / 4' });
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cart.addPhoto).toHaveBeenCalledWith(photo, '4x6', 'landscape');
});

it('keeps a size chosen when it is clicked again', async () => {
    const { user } = renderDialog();
    await user.click(sizeButton(/4 × 6 in/));
    expect(sizeButton(/4 × 6 in/)).toHaveAttribute('aria-pressed', 'true');
});

it('adds the default size', async () => {
    const { user, cart, onClose } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cart.addPhoto).toHaveBeenCalledWith(photo, '4x6', 'portrait');
    expect(onClose).toHaveBeenCalledTimes(1);
});

it('adds the chosen size', async () => {
    const { user, cart } = renderDialog();
    await user.click(sizeButton(/8 × 10 in/));
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cart.addPhoto).toHaveBeenCalledWith(photo, '8x10', 'portrait');
});

it('cancels without adding', async () => {
    const { user, cart, onClose } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(cart.addPhoto).not.toHaveBeenCalled();
});

it('closes with Escape', async () => {
    const { user, onClose } = renderDialog();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
});

it('waits for the prices', () => {
    renderDialog({ prices: null });
    expect(screen.getByRole('progressbar')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

it('shows why there are no prices', () => {
    renderDialog({ prices: null, pricesError: 'No prices' });
    expect(screen.getByRole('alert')).toHaveTextContent('No prices');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

it('cannot add when no size is sold', () => {
    renderDialog({ prices: new Map() });
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

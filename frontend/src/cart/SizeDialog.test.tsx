import { screen } from '@testing-library/react';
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

it('lists every size with its price, with the first chosen', () => {
    renderDialog();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /4 × 6 in\s*\$3\.00/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /8 × 10 in\s*\$12\.00/ })).not.toBeChecked();
});

it('adds the default size', async () => {
    const { user, cart, onClose } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cart.addPhoto).toHaveBeenCalledWith(photo, '4x6');
    expect(onClose).toHaveBeenCalledTimes(1);
});

it('adds the chosen size', async () => {
    const { user, cart } = renderDialog();
    await user.click(screen.getByRole('radio', { name: /8 × 10 in/ }));
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(cart.addPhoto).toHaveBeenCalledWith(photo, '8x10');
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

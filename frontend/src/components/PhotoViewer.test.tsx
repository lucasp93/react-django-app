import { act, screen } from '@testing-library/react';
import { makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import PhotoViewer from './PhotoViewer';

async function renderViewer() {
    const onClose = jest.fn();
    const view = renderApp(<PhotoViewer photo={makePhoto()} onClose={onClose} />);
    await act(async () => {}); // The button that gets the focus updates once more.
    return { onClose, ...view };
}

it('shows the photo and its name', async () => {
    await renderViewer();
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Beach' })).toHaveAttribute('src', 'https://example.com/beach.jpg');
    expect(screen.getByText('Beach')).toBeVisible();
});

it('focuses the close button', async () => {
    await renderViewer();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
});

it('closes with the button', async () => {
    const { user, onClose } = await renderViewer();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
});

it('closes on a click on the photo', async () => {
    const { user, onClose } = await renderViewer();
    await user.click(screen.getByRole('img', { name: 'Beach' }));
    expect(onClose).toHaveBeenCalledTimes(1);
});

it('closes with Escape', async () => {
    const { user, onClose } = await renderViewer();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
});

it('names the dialog for screen readers', async () => {
    await renderViewer();
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Beach');
});

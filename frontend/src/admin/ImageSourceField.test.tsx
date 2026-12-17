import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImageSourceField from './ImageSourceField';

const photo = (name = 'lake.jpg', type = 'image/jpeg') => new File(['pixels'], name, { type });

/** Keeps the value like the form does, and reports each change. */
function renderField(initialValue = '', props: { disabled?: boolean } = {}) {
    const onChange = jest.fn();
    function Field() {
        const [value, setValue] = useState<string | File>(initialValue);
        return (
            <ImageSourceField
                label="Image"
                value={value}
                initialValue={initialValue}
                required
                {...props}
                onChange={(next) => {
                    onChange(next);
                    setValue(next);
                }}
            />
        );
    }
    const user = userEvent.setup();
    render(<Field />);
    return { user, onChange };
}

const sourceButton = (name: string) => screen.getByRole('button', { name });
const fileInput = () => screen.getByLabelText('Image: file from the device');

it('starts with the URL for a new photo', async () => {
    const { user, onChange } = renderField();
    expect(sourceButton('Add URL')).toHaveAttribute('aria-pressed', 'true');
    expect(sourceButton('Upload from device')).toHaveAttribute('aria-pressed', 'false');
    await user.type(screen.getByRole('textbox', { name: 'Image' }), 'h');
    expect(onChange).toHaveBeenLastCalledWith('h');
});

it('shows the drop zone when uploading from the device', async () => {
    const { user, onChange } = renderField();
    await user.click(sourceButton('Upload from device'));
    expect(screen.queryByRole('textbox', { name: 'Image' })).not.toBeInTheDocument();
    expect(screen.getByText(/Drag a photo here, or/)).toBeVisible();
    expect(fileInput()).toHaveAttribute('accept', 'image/*');
    expect(onChange).toHaveBeenLastCalledWith('');
});

it('takes a chosen photo, and lets it be removed', async () => {
    const { user, onChange } = renderField();
    await user.click(sourceButton('Upload from device'));
    const file = photo();
    await user.upload(fileInput(), file);
    expect(onChange).toHaveBeenLastCalledWith(file);
    expect(screen.getByText('lake.jpg')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Remove lake.jpg' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(fileInput()).toBeInTheDocument();
});

it('takes a dragged photo', async () => {
    const { user, onChange } = renderField();
    await user.click(sourceButton('Upload from device'));
    const file = photo();
    fireEvent.drop(screen.getByText(/Drag a photo here/).closest('label')!, { dataTransfer: { files: [file] } });
    expect(onChange).toHaveBeenLastCalledWith(file);
});

it('refuses files that are not images', async () => {
    const { user, onChange } = renderField();
    await user.click(sourceButton('Upload from device'));
    onChange.mockClear();
    fireEvent.drop(screen.getByText(/Drag a photo here/).closest('label')!, { dataTransfer: { files: [photo('notes.pdf', 'application/pdf')] } });
    expect(screen.getByText('Only image files can be uploaded.')).toBeVisible();
    expect(onChange).not.toHaveBeenCalled();
});

it('starts with the device for a photo already in the storage', () => {
    renderField('photos/lake.jpg');
    expect(sourceButton('Upload from device')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Current file: photos/lake.jpg')).toBeVisible();
});

it('brings back the saved URL when going back to it', async () => {
    const { user, onChange } = renderField('https://example.com/lake.jpg');
    expect(screen.getByRole('textbox', { name: 'Image' })).toHaveValue('https://example.com/lake.jpg');
    await user.click(sourceButton('Upload from device'));
    expect(onChange).toHaveBeenLastCalledWith('');
    await user.click(sourceButton('Add URL'));
    expect(onChange).toHaveBeenLastCalledWith('https://example.com/lake.jpg');
    expect(screen.getByRole('textbox', { name: 'Image' })).toHaveValue('https://example.com/lake.jpg');
});

it('can be disabled', () => {
    renderField('', { disabled: true });
    expect(sourceButton('Add URL')).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Image' })).toBeDisabled();
});

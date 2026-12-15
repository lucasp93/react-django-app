import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PasswordField from './PasswordField';

const input = () => screen.getByLabelText(/^Password/);
const toggle = () => screen.getByRole('button', { name: /^(Show|Hide) password$/ });

it('starts hidden', () => {
    render(<PasswordField label="Password" />);
    expect(input()).toHaveAttribute('type', 'password');
    expect(toggle()).toHaveAccessibleName('Show password');
    expect(toggle()).toHaveAttribute('title', 'Show password');
    expect(screen.getByTestId('VisibilityIcon')).toBeInTheDocument();
});

it('shows and hides what was typed', async () => {
    render(<PasswordField label="Password" />);
    await userEvent.type(input(), 'P4ss word!');

    await userEvent.click(toggle());
    expect(input()).toHaveAttribute('type', 'text');
    expect(input()).toHaveValue('P4ss word!');
    expect(toggle()).toHaveAccessibleName('Hide password');
    expect(screen.getByTestId('VisibilityOffIcon')).toBeInTheDocument();

    await userEvent.click(toggle());
    expect(input()).toHaveAttribute('type', 'password');
    expect(input()).toHaveValue('P4ss word!');
});

it('keeps the focus in the input', async () => {
    render(<PasswordField label="Password" />);
    await userEvent.click(input());
    await userEvent.click(toggle());
    expect(input()).toHaveFocus();
});

it('works with the keyboard', async () => {
    render(<PasswordField label="Password" />);
    await userEvent.click(input());
    await userEvent.tab();
    expect(toggle()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(input()).toHaveAttribute('type', 'text');
});

it('does not submit the form', async () => {
    const submit = jest.fn((event) => event.preventDefault());
    render(<form onSubmit={submit}><PasswordField label="Password" /></form>);
    await userEvent.click(toggle());
    expect(submit).not.toHaveBeenCalled();
    expect(toggle()).toHaveAttribute('type', 'button');
});

it('is not corrected or spell-checked while visible', async () => {
    render(<PasswordField label="Password" />);
    await userEvent.click(toggle());
    expect(input()).toHaveAttribute('spellcheck', 'false');
    expect(input()).toHaveAttribute('autocapitalize', 'none');
    expect(input()).toHaveAttribute('autocorrect', 'off');
});

it('passes the other properties to the input', () => {
    render(<PasswordField label="Password" name="secret" autoComplete="new-password" required error helperText="Too short." />);
    expect(input()).toHaveAttribute('name', 'secret');
    expect(input()).toHaveAttribute('autocomplete', 'new-password');
    expect(input()).toBeRequired();
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Too short.')).toBeVisible();
});

it('can be controlled', () => {
    function Controlled() {
        const [value, setValue] = useState('start');
        return <PasswordField label="Password" value={value} onChange={(event) => setValue(event.target.value)} />;
    }
    render(<Controlled />);
    fireEvent.change(input(), { target: { value: 'changed' } });
    expect(input()).toHaveValue('changed');
});

it('can be disabled', () => {
    render(<PasswordField label="Password" disabled />);
    expect(input()).toBeDisabled();
    expect(toggle()).toBeDisabled();
});

it('names the button after its field', () => {
    render(<PasswordField label="New password (optional)" />);
    expect(screen.getByRole('button', { name: 'Show new password' })).toBeVisible();
});

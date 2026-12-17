import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { deferred, lastRequest, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { choose, renderApp } from '../../test/render';
import { CONTACT_ADDRESS, CONTACT_EMAIL, CONTACT_PHONE } from '../constants/app.constant';
import Contact from './Contact';

const URL = 'POST /api/contact/';
const send = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Send message' }));

async function fillIn(user: UserEvent) {
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ann');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'ann@example.com');
    await choose(user, /Type of session/, 'Wedding');
    await user.type(screen.getByRole('textbox', { name: 'Message' }), 'Hello!');
}

it('shows the form and the response time', () => {
    renderApp(<Contact />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("Let's capture moments");
    expect(screen.getByTestId('PhotoCameraOutlinedIcon')).toBeInTheDocument();
    expect(screen.getByText(/Usual response time/)).toHaveTextContent(/hours/);
});

it('marks the required fields', () => {
    renderApp(<Contact />);
    for (const name of ['Name', 'Email', 'Message']) expect(screen.getByRole('textbox', { name })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Phone' })).not.toBeRequired();
    expect(screen.getByLabelText('Preferred date')).not.toBeRequired();
});

it.each([['Name', '100'], ['Phone', '30'], ['Message', '5000']])('limits %s to %s characters, like the API', (name, limit) => {
    renderApp(<Contact />);
    expect(screen.getByRole('textbox', { name })).toHaveAttribute('maxlength', limit);
});

it('offers the events and Other', async () => {
    const { user } = renderApp(<Contact />);
    await user.click(screen.getByRole('combobox', { name: /Type of session/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Wedding', 'Birthday', 'Family', 'Other']);
});

it('is not sent empty', async () => {
    const { user } = renderApp(<Contact />);
    await send(user);
    expect(requests()).toHaveLength(0);
});

it('leaves out the optional fields that are empty', async () => {
    mockApi({ [URL]: reply(204) });
    const { user } = renderApp(<Contact />);
    await fillIn(user);
    await send(user);
    await screen.findByText(/Your message was sent/);
    expect(lastRequest('POST').body).toEqual({ name: 'Ann', email: 'ann@example.com', event: 'wedding', message: 'Hello!' });
});

it('sends the optional fields', async () => {
    mockApi({ [URL]: reply(204) });
    const { user } = renderApp(<Contact />);
    await fillIn(user);
    await user.type(screen.getByRole('textbox', { name: 'Phone' }), '555 1234');
    await user.type(screen.getByLabelText('Preferred date'), '2027-05-20');
    await send(user);
    await screen.findByText(/Your message was sent/);
    expect(lastRequest('POST').body).toMatchObject({ phone: '555 1234', date: '2027-05-20' });
});

it('confirms where the reply will arrive, and allows another message', async () => {
    mockApi({ [URL]: reply(204) });
    const { user } = renderApp(<Contact />);
    await fillIn(user);
    await send(user);
    expect(await screen.findByRole('alert')).toHaveTextContent("You'll get a reply at ann@example.com");
    await user.click(screen.getByRole('button', { name: 'Send another' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');
});

it('cannot be sent twice', async () => {
    const sent = deferred();
    mockApi({ [URL]: sent.handler });
    const { user } = renderApp(<Contact />);
    await fillIn(user);
    await send(user);
    expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();
    sent.resolve({});
    expect(await screen.findByText(/Your message was sent/)).toBeVisible();
});

it.each([
    ['invalid data', reply(400, { date: ['Wrong format.'] }), 'Date: Wrong format.'],
    ['the hourly limit', reply(429, { detail: 'Request was throttled.' }), 'Request was throttled.'],
    ['a failed delivery', reply(502, { detail: 'Could not be sent.' }), 'Could not be sent.'],
    ['a response that is not JSON', replyText(500), 'Something went wrong. Please try again.'],
    ['a network error', networkError, 'Could not reach the server. Please try again.'],
])('explains %s and keeps what was typed', async (_, response, message) => {
    mockApi({ [URL]: response });
    const { user } = renderApp(<Contact />);
    await fillIn(user);
    await send(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('Hello!');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
});

it('shows the ways to get in touch beside the form', () => {
    renderApp(<Contact />);
    const panel = screen.getByRole('region', { name: 'Get in touch' });
    expect(within(panel).getByRole('link', { name: CONTACT_PHONE })).toHaveAttribute('href', `tel:${CONTACT_PHONE.replace(/\s/g, '')}`);
    expect(within(panel).getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
    expect(within(panel).getByText(CONTACT_ADDRESS)).toBeVisible();
    expect(within(panel).getByText(/Usual response time/)).toHaveTextContent(/hours/);
    expect(panel).toHaveClass('bg-gray-100');
    // The form comes after it, on a light grey background.
    const form = screen.getByRole('textbox', { name: 'Message' }).closest('form')!;
    expect(panel.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(form).toHaveClass('bg-gray-100');
});

it('keeps the ways to get in touch after sending', async () => {
    mockApi({ [URL]: reply(204) });
    const { user } = renderApp(<Contact />);
    await fillIn(user);
    await send(user);
    await screen.findByText(/Your message was sent/);
    expect(screen.getByRole('region', { name: 'Get in touch' })).toBeVisible();
});

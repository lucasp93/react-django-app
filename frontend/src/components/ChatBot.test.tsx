import { screen, within } from '@testing-library/react';
import { deferred, mockApi, networkError, reply, replyText, lastRequest } from '../../test/api';
import { renderApp } from '../../test/render';
import ChatBot from './ChatBot';
import { greetingKey } from './chatGreeting';

const URL = 'POST /api/chat/';

async function ask(user: ReturnType<typeof renderApp>['user'], text: string) {
    await user.type(screen.getByRole('textbox', { name: 'Type your question' }), text);
    await user.click(screen.getByRole('button', { name: 'Send' }));
}

async function openChat(user: ReturnType<typeof renderApp>['user']) {
    await user.click(screen.getByRole('button', { name: 'Open the assistant' }));
}

it.each([
    [0, 'chatBot.greetingDay'],
    [11, 'chatBot.greetingDay'],
    [12, 'chatBot.greetingAfternoon'],
    [18, 'chatBot.greetingAfternoon'],
    [19, 'chatBot.greetingNight'],
    [23, 'chatBot.greetingNight'],
])('greets at hour %i with %s', (hour, key) => {
    expect(greetingKey(hour)).toBe(key);
});

it('is a closed round button until it is opened and closed', async () => {
    const { user } = renderApp(<ChatBot />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await openChat(user);
    expect(screen.getByRole('dialog', { name: 'Assistant' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Close the assistant' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await openChat(user);
    expect(screen.getByRole('dialog')).toBeVisible();
});

it('greets, and asks how it can help on a new line', async () => {
    jest.spyOn(Date.prototype, 'getHours').mockReturnValue(9);
    const { user } = renderApp(<ChatBot />);
    await openChat(user);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/^Good day/)).toBeVisible();
    expect(within(dialog).getByTestId('WavingHandIcon')).toBeVisible();
    expect(within(dialog).getByText('How can I help you today?').tagName).toBe('P');
});

it('sends the conversation and shows the reply with its formatting and links', async () => {
    mockApi({ [URL]: { reply: 'See **Beach**: [Beach day](/albums/2)\n\n| Size | Price |\n|---|---|\n| 4x6 | $3.00 |' } });
    const { user, location } = renderApp(<ChatBot />);
    await openChat(user);
    await ask(user, 'Prices?');
    expect(await screen.findByRole('table')).toBeVisible();
    expect(screen.getByRole('cell', { name: '$3.00' })).toBeVisible();
    expect(screen.getByText('Beach', { selector: 'strong' })).toBeVisible();
    expect(lastRequest('POST', '/api/chat/').body).toEqual({ messages: [{ role: 'user', content: 'Prices?' }] });
    await user.click(screen.getByRole('link', { name: 'Beach day' }));
    expect(location.path).toBe('/albums/2');
});

it('sends the earlier messages too', async () => {
    mockApi({ [URL]: { reply: 'Hello' } });
    const { user } = renderApp(<ChatBot />);
    await openChat(user);
    await ask(user, 'Hi');
    await screen.findByText('Hello');
    await ask(user, 'And?');
    await screen.findAllByText('Hello');
    expect(lastRequest('POST', '/api/chat/').body).toEqual({
        messages: [
            { role: 'user', content: 'Hi' },
            { role: 'assistant', content: 'Hello' },
            { role: 'user', content: 'And?' },
        ],
    });
});

it('opens other sites in a new tab, safely, and never loads pictures or runs HTML', async () => {
    mockApi({ [URL]: { reply: '[Out](https://example.com) ![pic](https://evil.example/x.png) <script>alert(1)</script> [bad](javascript:alert(1))' } });
    const { user } = renderApp(<ChatBot />);
    await openChat(user);
    await ask(user, 'x');
    const link = await screen.findByRole('link', { name: 'Out' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
});

it('disables sending while waiting, and while the message is empty', async () => {
    const answer = deferred();
    mockApi({ [URL]: answer.handler });
    const { user } = renderApp(<ChatBot />);
    await openChat(user);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    await ask(user, 'Hi');
    expect(screen.getByText('Writing a reply...')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    answer.resolve({ reply: 'Done' });
    expect(await screen.findByText('Done')).toBeVisible();
    expect(screen.queryByText('Writing a reply...')).not.toBeInTheDocument();
});

it.each([
    ['an error status', reply(503, { detail: 'x' })],
    ['a page that is not JSON', replyText(502)],
    ['no connection', networkError],
])('shows a friendly error on %s, and leaves it out of the next request', async (_name, handler) => {
    mockApi({ [URL]: handler });
    const { user } = renderApp(<ChatBot />);
    await openChat(user);
    await ask(user, 'Hi');
    expect(await screen.findByText('The assistant is not available right now. Please try again later.')).toBeVisible();
    mockApi({ [URL]: { reply: 'Back' } });
    await ask(user, 'Again');
    await screen.findByText('Back');
    expect(lastRequest('POST', '/api/chat/').body).toEqual({
        messages: [{ role: 'user', content: 'Hi' }, { role: 'user', content: 'Again' }],
    });
});

describe('suggestions', () => {
    it('are shown below the greeting, and go away once the conversation starts', async () => {
        mockApi({ [URL]: { reply: 'Hello' } });
        const { user } = renderApp(<ChatBot />);
        await openChat(user);
        const group = screen.getByRole('group', { name: 'Suggestions' });
        expect(within(group).getAllByRole('button').map((button) => button.textContent)).toEqual([
            'Contact', 'About me', 'Experiences', 'Testimonials', 'Portfolio',
        ]);
        await ask(user, 'Hi');
        await screen.findByText('Hello');
        expect(screen.queryByRole('group', { name: 'Suggestions' })).not.toBeInTheDocument();
    });

    it('Contact gives the contact details and a link to the page', async () => {
        const { user, location } = renderApp(<ChatBot />);
        await openChat(user);
        await user.click(screen.getByRole('button', { name: 'Contact' }));
        expect(await screen.findByText(/\+1 555 012 3456/)).toBeVisible();
        expect(screen.getByText(/hello@example\.com/)).toBeVisible();
        await user.click(screen.getByRole('link', { name: 'Contact page' }));
        expect(location.path).toBe('/contact');
    });

    it('About me links to the page', async () => {
        const { user, location } = renderApp(<ChatBot />);
        await openChat(user);
        await user.click(screen.getByRole('button', { name: 'About me' }));
        await user.click(await screen.findByRole('link', { name: 'About me page' }));
        expect(location.path).toBe('/about-me');
    });

    it('Experiences summarizes the steps and links to the page', async () => {
        const { user, location } = renderApp(<ChatBot />);
        await openChat(user);
        await user.click(screen.getByRole('button', { name: 'Experiences' }));
        expect(await screen.findByText('Arrive and settle in:')).toBeVisible();
        expect(screen.getByText('Enjoy the session:')).toBeVisible();
        expect(screen.getByText('Relive the day:')).toBeVisible();
        await user.click(screen.getByRole('link', { name: 'Experiences page' }));
        expect(location.path).toBe('/info/experiences');
    });

    it('Testimonials shows one testimony and links to the page', async () => {
        const { user, location } = renderApp(<ChatBot />);
        await openChat(user);
        await user.click(screen.getByRole('button', { name: 'Testimonials' }));
        expect(await screen.findByText(/4\.8\/5/)).toBeVisible();
        expect(document.querySelectorAll('blockquote')).toHaveLength(1);
        await user.click(screen.getByRole('link', { name: 'Testimonials page' }));
        expect(location.path).toBe('/info/testimonials');
    });

    it('Portfolio lists every type of session with its albums, each one a link', async () => {
        mockApi({ 'GET /api/albums/': [
            { id: 1, name: 'Beach [day]', event: 'wedding', author: 'Ann' },
            { id: 2, name: 'Cake', event: 'birthday', author: 'Ann' },
        ] });
        const { user, location } = renderApp(<ChatBot />);
        await openChat(user);
        await user.click(screen.getByRole('button', { name: 'Portfolio' }));
        expect(await screen.findByRole('link', { name: 'Beach [day]' })).toBeVisible();
        expect(screen.getByRole('link', { name: 'Cake' })).toHaveAttribute('href', '/albums/2');
        for (const event of ['Wedding', 'Birthday', 'Family']) {
            expect(screen.getByRole('link', { name: event })).toHaveAttribute('href', `/portfolio/${event.toLowerCase()}`);
        }
        await user.click(screen.getByRole('link', { name: 'all the albums' }));
        expect(location.path).toBe('/albums');
    });

    it('Portfolio still lists the types of session when the albums cannot be loaded', async () => {
        mockApi({ 'GET /api/albums/': reply(500) });
        const { user } = renderApp(<ChatBot />);
        await openChat(user);
        await user.click(screen.getByRole('button', { name: 'Portfolio' }));
        expect(await screen.findByRole('link', { name: 'Wedding' })).toBeVisible();
    });
});

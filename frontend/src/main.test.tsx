import { act, screen } from '@testing-library/react';

jest.mock('./App', () => () => <p>The app</p>);

it('mounts the app in #root', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    root.id = 'root';
    await act(async () => {
        await import('./main');
    });
    expect(root).toContainElement(screen.getByText('The app'));
});

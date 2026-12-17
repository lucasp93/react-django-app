import { screen } from '@testing-library/react';
import { deferred, mockApi, networkError, reply, replyText } from '../../test/api';
import { makePhoto } from '../../test/fixtures';
import { renderApp } from '../../test/render';
import { SWIPER_ARROWS_CLASS } from '../constants/app.constant';
import PhotoGallery from './PhotoGallery';

const URL = 'GET /api/photos/?featured=True';

it('shows a spinner while loading', async () => {
    const photos = deferred();
    mockApi({ [URL]: photos.handler });
    renderApp(<PhotoGallery />);
    expect(screen.getByRole('progressbar')).toBeVisible();
    photos.resolve([]);
    expect(await screen.findByText('No featured photos yet')).toBeVisible();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('links each featured photo to its album', async () => {
    mockApi({ [URL]: [makePhoto({ album: 4 })] });
    const { user, location } = renderApp(<PhotoGallery />);
    await user.click(await screen.findByRole('link', { name: 'View the album of Beach' }));
    expect(location.path).toBe('/albums/4');
});

it('shows the ten newest, newest first', async () => {
    // The API returns the oldest first.
    mockApi({ [URL]: Array.from({ length: 12 }, (_, index) => makePhoto({ id: index + 1, name: `P${index + 1}` })) });
    renderApp(<PhotoGallery />);
    await screen.findByRole('img', { name: 'P12' });
    expect(screen.getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual(
        ['P12', 'P11', 'P10', 'P9', 'P8', 'P7', 'P6', 'P5', 'P4', 'P3'],
    );
});

it.each([
    ['a server error', reply(500, [])],
    ['a response that is not JSON', replyText(200)],
    ['a network error', networkError],
])('shows an error after %s', async (_, response) => {
    mockApi({ [URL]: response });
    renderApp(<PhotoGallery />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the photos.');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('shows the name and author of each photo without hover', async () => {
    mockApi({ [URL]: [makePhoto({ author: 'Bea' })] });
    renderApp(<PhotoGallery />);
    const name = await screen.findByText('Beach');
    expect(name.parentElement).toHaveTextContent('BeachBea');
    expect(name.parentElement!.className).not.toMatch(/opacity-0/);
});

it('uses the shared arrows of the carousels', async () => {
    mockApi({ [URL]: [makePhoto()] });
    const { container } = renderApp(<PhotoGallery />);
    await screen.findByText('Beach');
    for (const name of SWIPER_ARROWS_CLASS.split(' ')) expect(container.querySelector('.swiper')).toHaveClass(name);
});

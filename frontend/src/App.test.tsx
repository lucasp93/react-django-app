import { render, screen } from '@testing-library/react';
import { mockApi } from '../test/api';
import { SIZES } from '../test/fixtures';
import App from './App';

it('starts on the home page', async () => {
    mockApi({ 'GET /api/orders/sizes/': SIZES, 'GET /api/photos/?featured=True': [] });
    render(<App />);
    expect(await screen.findByText('No featured photos yet')).toBeVisible();
    expect(screen.getByRole('banner')).toBeVisible();
});

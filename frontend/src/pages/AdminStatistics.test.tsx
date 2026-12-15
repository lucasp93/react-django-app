import { act, screen, waitFor, within } from '@testing-library/react';
import { LineChart } from '@mui/x-charts/LineChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { deferred, mockApi, networkError, reply, replyText, requests } from '../../test/api';
import { choose, renderApp } from '../../test/render';
import AdminStatistics from './AdminStatistics';

// The real charts, watched to check what they are given: jsdom cannot measure what they draw.
jest.mock('@mui/x-charts/LineChart', () => {
    const actual = jest.requireActual('@mui/x-charts/LineChart');
    const { createElement } = jest.requireActual('react');
    return { ...actual, LineChart: jest.fn((props) => createElement(actual.LineChart, props)) };
});
jest.mock('@mui/x-charts/PieChart', () => {
    const actual = jest.requireActual('@mui/x-charts/PieChart');
    const { createElement } = jest.requireActual('react');
    return { ...actual, PieChart: jest.fn((props) => createElement(actual.PieChart, props)) };
});

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const url = (filters: Record<string, string> = {}) =>
    `/api/orders/stats/?${new URLSearchParams({ tz: TIME_ZONE, ...filters })}`;

const point = (date: string, completed = 0, pending = 0, cancelled = 0, sales = '0.00') => ({
    date, completed, pending, cancelled, sales,
});

const makeStats = (fields: object = {}) => ({
    months: ['2020-03', '2020-05', '2021-05', '2021-07'],
    statuses: { completed: 5, pending: 3, cancelled: 2 },
    sales: '1234.50',
    customers: 4,
    average_sale: '246.90',
    timeline: [point('2020-03-01', 2, 1, 0, '1000.00'), point('2020-04-01', 3, 2, 2, '234.50'), point('2999-01-01')],
    top_photos: [{ name: 'Beach', sold: 120 }, { name: 'Forest', sold: 25 }],
    ...fields,
});

function lineChart(label: string) {
    const props = jest.mocked(LineChart).mock.calls.map(([given]) => given).filter(({ series }) => series[0].label === label).at(-1)!;
    return { props, series: props.series[0], xAxis: props.xAxis![0], yAxis: props.yAxis![0] };
}

const pieData = () => jest.mocked(PieChart).mock.calls.at(-1)![0].series[0].data;

async function renderStatistics() {
    const view = renderApp(<AdminStatistics />);
    await screen.findByText('Total sales');
    return view;
}

beforeEach(() => {
    jest.mocked(LineChart).mockClear();
    jest.mocked(PieChart).mockClear();
    mockApi({ [`GET ${url()}`]: makeStats() });
});

describe('loading', () => {
    it('shows a spinner', async () => {
        const stats = deferred();
        mockApi({ [`GET ${url()}`]: stats.handler });
        renderApp(<AdminStatistics />);
        expect(screen.getByRole('progressbar')).toBeVisible();
        expect(screen.queryByText('Total sales')).not.toBeInTheDocument();
        stats.resolve(makeStats());
        expect(await screen.findByText('Total sales')).toBeVisible();
    });

    it('asks in the time zone of the browser', async () => {
        await renderStatistics();
        expect(requests()[0].url).toBe(url());
    });

    it.each([
        ['the API message', reply(403, { detail: 'Forbidden.' }), 'Forbidden.'],
        ['a default message', replyText(500), 'Could not load the statistics.'],
        ['a network error', networkError, 'Could not load the statistics.'],
    ])('shows %s when it fails', async (_, response, message) => {
        mockApi({ [`GET ${url()}`]: response });
        renderApp(<AdminStatistics />);
        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
});

it.each([
    ['Total sales', '$1,234.50'],
    ['Customers', '4'],
    ['Average sale', '$246.90'],
])('%s is %s', async (label, value) => {
    await renderStatistics();
    expect(screen.getByText(label).nextElementSibling).toHaveTextContent(value);
});

describe('orders by status', () => {
    it.each([
        ['Completed', '5', '50%'],
        ['Pending', '3', '30%'],
        ['Cancelled', '2', '20%'],
    ])('%s: %s, %s', async (label, count, percentage) => {
        await renderStatistics();
        const panel = screen.getByRole('heading', { name: 'Orders by status' }).closest('section')!;
        const row = within(panel).getAllByRole('listitem').find((item) => item.textContent?.startsWith(label));
        expect(row).toHaveTextContent(`${label}${count}${percentage}`);
    });

    it('shows the total', async () => {
        await renderStatistics();
        expect(screen.getByText('total orders').previousElementSibling).toHaveTextContent('10');
    });

    it('uses the singular for one order', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ statuses: { completed: 1, pending: 0, cancelled: 0 } }) });
        await renderStatistics();
        expect(screen.getByText('total order')).toBeVisible();
    });

    it('draws a slice for each status', async () => {
        await renderStatistics();
        expect(pieData().map(({ label, value }) => [label, value])).toEqual([['Completed', 5], ['Pending', 3], ['Cancelled', 2]]);
    });

    it('draws a gray ring without orders', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ statuses: { completed: 0, pending: 0, cancelled: 0 } }) });
        await renderStatistics();
        expect(pieData()).toEqual([expect.objectContaining({ label: 'No orders', value: 1 })]);
        expect(screen.getAllByText('0%')).toHaveLength(3);
    });

    it.each([
        [{ completed: 5, pending: 3, cancelled: 2 }, 5, '5 (50%)'],
        [{ completed: 0, pending: 0, cancelled: 0 }, 1, '0'],
    ])('labels the slices (%#)', async (statuses, value, label) => {
        mockApi({ [`GET ${url()}`]: makeStats({ statuses }) });
        await renderStatistics();
        const format = jest.mocked(PieChart).mock.calls.at(-1)![0].series[0].valueFormatter as unknown as (item: { value: number }) => string;
        expect(format({ value })).toBe(label);
    });
});

describe('timelines', () => {
    it('adds up the orders of every status, leaving future dates empty', async () => {
        await renderStatistics();
        expect(lineChart('Orders').series.data).toEqual([3, 7, null]);
    });

    it('shows the sales', async () => {
        await renderStatistics();
        expect(lineChart('Sales').series.data).toEqual([1000, 234.5, null]);
    });

    it('labels the months', async () => {
        await renderStatistics();
        expect(lineChart('Orders').xAxis.data).toEqual(['Mar 2020', 'Apr 2020', 'Jan 2999']);
        expect(screen.getByRole('heading', { name: 'Orders per month' })).toBeVisible();
        expect(screen.getByRole('heading', { name: 'Sales per month' })).toBeVisible();
    });

    it('formats the values', async () => {
        await renderStatistics();
        const format = (label: string, value: number | null) =>
            (lineChart(label).series.valueFormatter as (value: number | null, context: object) => string | null)(value, {});
        expect(format('Orders', 7)).toBe('7');
        expect(format('Sales', 1234.5)).toBe('$1,234.50');
        expect(format('Sales', null)).toBeNull();
    });

    it('formats the axes', async () => {
        await renderStatistics();
        const tick = (label: string, value: number) =>
            (lineChart(label).yAxis.valueFormatter as (value: number, context: object) => string)(value, {});
        expect(tick('Orders', 1500)).toBe('1.5K');
        expect(tick('Sales', 1500)).toBe('$1.5K');
        expect(lineChart('Orders').yAxis).toMatchObject({ min: 0, tickMinStep: 1 });
    });

    it('marks a single point, which would not be a line', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ timeline: [point('2020-03-01', 1), point('2999-01-01')] }) });
        await renderStatistics();
        expect(lineChart('Orders').series.showMark).toBe(true);
    });

    it('does not mark a line', async () => {
        await renderStatistics();
        expect(lineChart('Orders').series.showMark).toBe(false);
    });

    it('gives an empty chart a range', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ timeline: [point('2020-03-01')] }) });
        await renderStatistics();
        expect(lineChart('Orders').yAxis).toMatchObject({ max: 10 });
    });
});

describe('top photos', () => {
    it('shows what was sold, up to +100', async () => {
        await renderStatistics();
        expect(screen.getByText('Beach').nextElementSibling).toHaveTextContent('+100');
        expect(screen.getByText('Forest').nextElementSibling).toHaveTextContent('25');
        expect(screen.getByRole('progressbar', { name: 'Beach, photos sold' })).toHaveAttribute('aria-valuenow', '100');
        expect(screen.getByRole('progressbar', { name: 'Forest, photos sold' })).toHaveAttribute('aria-valuenow', '25');
    });

    it('shows exactly 100 as it is', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ top_photos: [{ name: 'Beach', sold: 100 }] }) });
        await renderStatistics();
        expect(screen.getByText('Beach').nextElementSibling).toHaveTextContent(/^100$/);
    });

    it('accepts repeated names', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ top_photos: [{ name: 'Beach', sold: 2 }, { name: 'Beach', sold: 1 }] }) });
        await renderStatistics();
        expect(screen.getAllByText('Beach')).toHaveLength(2);
    });

    it('says when none was sold', async () => {
        mockApi({ [`GET ${url()}`]: makeStats({ top_photos: [] }) });
        await renderStatistics();
        expect(screen.getByText('No photos sold in this period')).toBeVisible();
    });
});

describe('period', () => {
    it('offers the years with orders, newest first', async () => {
        const { user } = await renderStatistics();
        await user.click(screen.getByRole('combobox', { name: /Year/ }));
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['All years', '2021', '2020']);
    });

    it('needs a year to choose a month', async () => {
        await renderStatistics();
        expect(screen.getByRole('combobox', { name: /Month/ })).toHaveAttribute('aria-disabled', 'true');
    });

    it('offers only the months of that year with orders', async () => {
        mockApi({ [`GET ${url({ year: '2020' })}`]: makeStats() });
        const { user } = await renderStatistics();
        await choose(user, /Year/, '2020');
        await waitFor(() => expect(requests()).toHaveLength(2));
        await user.click(screen.getByRole('combobox', { name: /Month/ }));
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['All months', 'March', 'May']);
    });

    it('shows a month by day', async () => {
        mockApi({
            [`GET ${url({ year: '2020' })}`]: makeStats(),
            [`GET ${url({ year: '2020', month: '03' })}`]: makeStats({ timeline: [point('2020-03-01'), point('2020-03-02')] }),
        });
        const { user } = await renderStatistics();
        await choose(user, /Year/, '2020');
        await choose(user, /Month/, 'March');
        expect(await screen.findByRole('heading', { name: 'Orders per day' })).toBeVisible();
        expect(lineChart('Orders').xAxis.data).toEqual(['Mar 1', 'Mar 2']);
    });

    it.each([
        ['May', { year: '2021', month: '05' }],
        ['March', { year: '2021' }],
    ] as [string, Record<string, string>][])('changing the year after %s asks for %o', async (month, expected) => {
        const number = month === 'May' ? '05' : '03';
        mockApi({
            [`GET ${url({ year: '2020' })}`]: makeStats(),
            [`GET ${url({ year: '2020', month: number })}`]: makeStats(),
            [`GET ${url(expected)}`]: makeStats({ customers: 77 }),
        });
        const { user } = await renderStatistics();
        await choose(user, /Year/, '2020');
        await choose(user, /Month/, month);
        await choose(user, /Year/, '2021');
        expect(await screen.findByText('77')).toBeVisible();
    });

    it('can go back to all years', async () => {
        mockApi({ [`GET ${url({ year: '2020' })}`]: makeStats({ customers: 77 }) });
        const { user } = await renderStatistics();
        await choose(user, /Year/, '2020');
        await screen.findByText('77');
        await choose(user, /Year/, 'All years');
        await waitFor(() => expect(screen.queryByText('77')).not.toBeInTheDocument());
        expect(requests('GET', url())).toHaveLength(2);
    });

    it('ignores the response of the period that was left', async () => {
        const slow = deferred();
        mockApi({ [`GET ${url({ year: '2020' })}`]: slow.handler, [`GET ${url({ year: '2021' })}`]: makeStats({ customers: 88 }) });
        const { user } = await renderStatistics();
        await choose(user, /Year/, '2020');
        await choose(user, /Year/, '2021');
        await screen.findByText('88');
        await act(async () => {
            slow.resolve(makeStats({ customers: 77 }));
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(screen.getByText('88')).toBeVisible();
    });

    it('hides the old figures after an error', async () => {
        mockApi({ [`GET ${url({ year: '2020' })}`]: reply(500, { detail: 'Failed.' }) });
        const { user } = await renderStatistics();
        await choose(user, /Year/, '2020');
        expect(await screen.findByText('Failed.')).toBeVisible();
        expect(screen.queryByText('Total sales')).not.toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: /Year/ })).toBeVisible();
    });
});

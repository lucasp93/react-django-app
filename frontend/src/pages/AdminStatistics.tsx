import { ReactNode, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { LineChart } from '@mui/x-charts/LineChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { apiFetch, errorMessage } from '../auth/api';
import { CURRENCY_SYMBOL, formatPrice } from '../cart/CartContext';
import { ORDER_STATUSES } from '../components/orderStatus';
import { OrderStatus } from '../interfaces/Interfaces';

/** Empty for all of them. A month always has a year. */
interface Period {
    /** Such as 2026. */
    year: string;
    /** Two digits, such as 01. */
    month: string;
}

type TimelinePoint = Record<OrderStatus, number> & {
    /** First day of the month, or the day itself, such as 2026-12-01. */
    date: string;
    sales: string;
};

interface Statistics {
    /** The ones with orders, such as 2026-12, oldest first. */
    months: string[];
    statuses: Record<OrderStatus, number>;
    sales: string;
    customers: number;
    average_sale: string;
    timeline: TimelinePoint[];
    top_photos: { name: string; sold: number }[];
}

const LINE_COLOR = '#1976d2';
/** Photos sold that fill the whole bar. */
const MAX_SOLD = 100;
const CHART_HEIGHT = 300;

const compactNumber = new Intl.NumberFormat('en', { notation: 'compact' });

/** Without a time, the date would be read as UTC and could be the day before. */
const parseDate = (date: string) => new Date(`${date}T00:00`);
const formatDate = (date: string, options: Intl.DateTimeFormatOptions) => parseDate(date).toLocaleDateString('en', options);

const countOrders = (statuses: Record<OrderStatus, number>) =>
    ORDER_STATUSES.reduce((sum, { value }) => sum + statuses[value], 0);

function Panel({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) {
    return (
        <Paper component="section" className={`min-w-0 rounded-lg p-4 shadow-md sm:p-6 ${className}`}>
            <Typography variant="h6" component="h3" className="mb-4">{title}</Typography>
            {children}
        </Paper>
    );
}

function StatCard({ label, value }: { label: string; value: string }) {
    return (
        <Paper className="rounded-lg p-4 shadow-md sm:p-6">
            <Typography className="text-gray-600">{label}</Typography>
            <Typography variant="h4" component="p" className="wrap-anywhere">{value}</Typography>
        </Paper>
    );
}

interface TimelineChartProps {
    label: string;
    /** Already formatted. */
    dates: string[];
    /** Null for the dates that have not come yet. */
    values: (number | null)[];
    formatValue: (value: number) => string;
    formatTick: (value: number) => string;
    /** Smallest distance between the values on the axis. */
    minStep?: number;
}

function TimelineChart({ label, dates, values, formatValue, formatTick, minStep }: TimelineChartProps) {
    // A line needs two points: show a dot when there is only one.
    const showMark = values.filter((value) => value !== null).length === 1;

    return (
        <LineChart
            height={CHART_HEIGHT}
            margin={{ left: 0, right: 36 }}
            hideLegend
            grid={{ horizontal: true }}
            xAxis={[{ data: dates, scaleType: 'point' }]}
            yAxis={[{
                width: 56,
                min: 0,
                // Without data the axis has no range, and its zero would be drawn in the middle.
                max: values.some(Boolean) ? undefined : 10,
                tickMinStep: minStep,
                disableLine: true,
                disableTicks: true,
                valueFormatter: formatTick,
            }]}
            series={[{
                label, color: LINE_COLOR, curve: 'linear', showMark, data: values,
                valueFormatter: (value) => (value === null ? null : formatValue(value)),
            }]}
        />
    );
}

function StatusChart({ statuses }: { statuses: Statistics['statuses'] }) {
    const total = countOrders(statuses);
    const percentage = (count: number) => `${total ? Math.round((count / total) * 100) : 0}%`;

    return (
        <>
            <div className="relative">
                <PieChart
                    height={200}
                    hideLegend
                    margin={0}
                    series={[{
                        innerRadius: '68%',
                        outerRadius: '100%',
                        data: total
                            ? ORDER_STATUSES.map(({ value, label, color }) => ({ id: value, label, color, value: statuses[value] }))
                            : [{ id: 'none', label: 'No orders', color: '#e5e7eb', value: 1 }],
                        valueFormatter: ({ value }) => (total ? `${value} (${percentage(value)})` : '0'),
                    }]}
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-medium">{total}</span>
                    <span className="text-sm text-gray-600">{total === 1 ? 'total order' : 'total orders'}</span>
                </div>
            </div>
            <ul className="mt-4">
                {ORDER_STATUSES.map(({ value, label, color }) => (
                    <li key={value} className="flex items-center gap-2 py-1">
                        <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
                        <span className="grow">{label}</span>
                        <span className="text-gray-600 tabular-nums">{statuses[value]}</span>
                        <span className="w-12 text-right font-medium tabular-nums">{percentage(statuses[value])}</span>
                    </li>
                ))}
            </ul>
        </>
    );
}

function TopPhotos({ photos }: { photos: Statistics['top_photos'] }) {
    if (photos.length === 0) return <Typography className="text-gray-600">No photos sold in this period</Typography>;
    return (
        <ul className="flex flex-col gap-5">
            {photos.map(({ name, sold }, index) => (
                // Two deleted photos can share a name with a newer one.
                <li key={`${name}-${index}`}>
                    <div className="mb-1 flex justify-between gap-4">
                        <span className="truncate">{name}</span>
                        <span className="font-medium tabular-nums">{sold > MAX_SOLD ? `+${MAX_SOLD}` : sold}</span>
                    </div>
                    <LinearProgress
                        variant="determinate"
                        value={Math.min((sold / MAX_SOLD) * 100, 100)}
                        aria-label={`${name}, photos sold`}
                        className="h-2 rounded-full"
                    />
                </li>
            ))}
        </ul>
    );
}

function StatisticsContent({ statistics, period }: { statistics: Statistics; period: Period }) {
    const { statuses, sales, customers, average_sale, timeline, top_photos } = statistics;
    const interval = period.month ? 'day' : 'month';
    const dates = timeline.map(({ date }) =>
        formatDate(date, period.month ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' }));
    const now = new Date();
    const valuesOf = (getValue: (point: TimelinePoint) => number) =>
        timeline.map((point) => (parseDate(point.date) > now ? null : getValue(point)));

    return (
        <>
            <Typography variant="h5" component="h2">Orders</Typography>
            <div className="grid gap-4 lg:grid-cols-3">
                <Panel title={`Orders per ${interval}`} className="lg:col-span-2">
                    <TimelineChart
                        label="Orders"
                        dates={dates}
                        values={valuesOf(countOrders)}
                        formatValue={String}
                        formatTick={(value) => compactNumber.format(value)}
                        minStep={1}
                    />
                </Panel>
                <Panel title="Orders by status"><StatusChart statuses={statuses} /></Panel>
            </div>

            <div>
                <Typography variant="h5" component="h2">Sales</Typography>
                <Typography variant="body2" className="text-gray-600">Only completed orders are included.</Typography>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Total sales" value={formatPrice(Number(sales))} />
                <StatCard label="Customers" value={String(customers)} />
                <StatCard label="Average sale" value={formatPrice(Number(average_sale))} />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
                <Panel title={`Sales per ${interval}`} className="lg:col-span-2">
                    <TimelineChart
                        label="Sales"
                        dates={dates}
                        values={valuesOf((point) => Number(point.sales))}
                        formatValue={formatPrice}
                        formatTick={(value) => `${CURRENCY_SYMBOL}${compactNumber.format(value)}`}
                    />
                </Panel>
                <Panel title="Top photos sold"><TopPhotos photos={top_photos} /></Panel>
            </div>
        </>
    );
}

interface PeriodFilterProps {
    months: Statistics['months'];
    value: Period;
    onChange: (period: Period) => void;
}

/** Year and month selects, with only the ones that have orders. */
function PeriodFilter({ months, value: { year, month }, onChange }: PeriodFilterProps) {
    const years = [...new Set(months.map((item) => item.slice(0, 4)))].reverse();
    // Each field shows its "all" option, which has an empty value.
    const slotProps = { select: { displayEmpty: true }, inputLabel: { shrink: true } };

    return (
        <Paper className="flex w-full gap-4 self-center rounded-lg p-4 shadow-md sm:w-auto">
            <TextField
                select
                label="Year"
                size="small"
                value={year}
                // Keep the month when the new year also has it.
                onChange={({ target }) => onChange({ year: target.value, month: months.includes(`${target.value}-${month}`) ? month : '' })}
                slotProps={slotProps}
                className="grow sm:w-40"
            >
                <MenuItem value="">All years</MenuItem>
                {years.map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
            </TextField>
            <TextField
                select
                label="Month"
                size="small"
                disabled={!year}
                value={month}
                onChange={({ target }) => onChange({ year, month: target.value })}
                slotProps={slotProps}
                className="grow sm:w-40"
            >
                <MenuItem value="">All months</MenuItem>
                {months.filter((item) => year && item.startsWith(year)).map((item) => (
                    <MenuItem key={item} value={item.slice(5)}>{formatDate(`${item}-01`, { month: 'long' })}</MenuItem>
                ))}
            </TextField>
        </Paper>
    );
}

/** Order and sales figures. */
function AdminStatistics() {
    const [period, setPeriod] = useState<Period>({ year: '', month: '' });
    // Keeps the period it belongs to, as the previous one stays visible while loading.
    const [loaded, setLoaded] = useState<{ period: Period; statistics: Statistics } | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let stale = false;
        const query = new URLSearchParams({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
        if (period.year) query.set('year', period.year);
        if (period.month) query.set('month', period.month);
        apiFetch(`/api/orders/stats/?${query}`)
            .then(async (response) => {
                const data = await response.json().catch(() => null);
                if (stale) return;
                if (response.ok) {
                    setLoaded({ period, statistics: data });
                    setError('');
                } else {
                    setError(errorMessage(data, 'Could not load the statistics.'));
                }
            })
            .catch(() => {
                if (!stale) setError('Could not load the statistics.');
            });
        return () => {
            stale = true;
        };
    }, [period]);

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">Statistics</Typography>
            {loaded && <PeriodFilter months={loaded.statistics.months} value={period} onChange={setPeriod} />}
            {error && <Alert severity="error">{error}</Alert>}
            {!loaded && !error && <CircularProgress className="self-center" />}
            {/* Hidden after an error, so that old figures are not read as the selected period. */}
            {loaded && !error && <StatisticsContent {...loaded} />}
        </div>
    );
}

export default AdminStatistics;

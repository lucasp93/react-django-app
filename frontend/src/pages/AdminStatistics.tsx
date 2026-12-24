import { ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { formatPrice } from '../cart/CartContext';
import { orderStatuses } from '../components/orderStatus';
import { getSettings } from '../settings/settingsStore';
import { OrderStatus, PeriodFilterProps, Statistics, StatisticsPeriod, TimelineChartProps, TimelinePoint } from '../interfaces/Interfaces';
import { COMPACT_NUMBER_FORMAT, STATS_CHART_HEIGHT, STATS_LINE_COLOR, STATS_MAX_SOLD } from '../constants/app.constant';

/** Without a time, the date would be read as UTC and could be the day before. */
const parseDate = (date: string) => new Date(`${date}T00:00`);
/** In the language chosen in the app, not the browser's. */
const formatDate = (date: string, options: Intl.DateTimeFormatOptions, language = 'en') =>
    parseDate(date).toLocaleDateString(language, options);

const countOrders = (statuses: Record<OrderStatus, number>) =>
    getSettings().order_statuses.reduce((sum, { value }) => sum + statuses[value], 0);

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

function TimelineChart({ label, dates, values, formatValue, formatTick, minStep }: TimelineChartProps) {
    // A line needs two points: show a dot when there is only one.
    const showMark = values.filter((value) => value !== null).length === 1;

    return (
        <LineChart
            height={STATS_CHART_HEIGHT}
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
                label, color: STATS_LINE_COLOR, curve: 'linear', showMark, data: values,
                valueFormatter: (value) => (value === null ? null : formatValue(value)),
            }]}
        />
    );
}

function StatusChart({ statuses }: { statuses: Statistics['statuses'] }) {
    const { t } = useTranslation();
    const statusList = orderStatuses(t);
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
                            ? statusList.map(({ value, label, color }) => ({ id: value, label, color, value: statuses[value] }))
                            : [{ id: 'none', label: t('adminStatisticsPage.noOrders'), color: '#e5e7eb', value: 1 }],
                        valueFormatter: ({ value }) => (total ? `${value} (${percentage(value)})` : '0'),
                    }]}
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-medium">{total}</span>
                    <span className="text-sm text-gray-600">{t('adminStatisticsPage.totalOrders', { count: total })}</span>
                </div>
            </div>
            <ul className="mt-4">
                {statusList.map(({ value, label, color }) => (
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
    const { t } = useTranslation();
    if (photos.length === 0) return <Typography className="text-gray-600">{t('adminStatisticsPage.noPhotosSold')}</Typography>;
    return (
        <ul className="flex flex-col gap-5">
            {photos.map(({ name, sold }, index) => (
                // Two deleted photos can share a name with a newer one.
                <li key={`${name}-${index}`}>
                    <div className="mb-1 flex justify-between gap-4">
                        <span className="truncate">{name}</span>
                        <span className="font-medium tabular-nums">{sold > STATS_MAX_SOLD ? `+${STATS_MAX_SOLD}` : sold}</span>
                    </div>
                    <LinearProgress
                        variant="determinate"
                        value={Math.min((sold / STATS_MAX_SOLD) * 100, 100)}
                        aria-label={t('adminStatisticsPage.photosSold', { name })}
                        className="h-2 rounded-full"
                    />
                </li>
            ))}
        </ul>
    );
}

function StatisticsContent({ statistics, period }: { statistics: Statistics; period: StatisticsPeriod }) {
    const { t, i18n } = useTranslation();
    const { statuses, sales, customers, average_sale, timeline, top_photos } = statistics;
    const perDay = Boolean(period.month);
    const dates = timeline.map(({ date }) =>
        formatDate(date, perDay ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' }, i18n.resolvedLanguage));
    const now = new Date();
    const valuesOf = (getValue: (point: TimelinePoint) => number) =>
        timeline.map((point) => (parseDate(point.date) > now ? null : getValue(point)));

    return (
        <>
            <Typography variant="h5" component="h2">{t('adminStatisticsPage.orders')}</Typography>
            <div className="grid gap-4 lg:grid-cols-3">
                <Panel title={t(perDay ? 'adminStatisticsPage.ordersPerDay' : 'adminStatisticsPage.ordersPerMonth')} className="lg:col-span-2">
                    <TimelineChart
                        label={t('adminStatisticsPage.orders')}
                        dates={dates}
                        values={valuesOf(countOrders)}
                        formatValue={String}
                        formatTick={(value) => COMPACT_NUMBER_FORMAT.format(value)}
                        minStep={1}
                    />
                </Panel>
                <Panel title={t('adminStatisticsPage.ordersByStatus')}><StatusChart statuses={statuses} /></Panel>
            </div>

            <div>
                <Typography variant="h5" component="h2">{t('adminStatisticsPage.sales')}</Typography>
                <Typography variant="body2" className="text-gray-600">{t('adminStatisticsPage.completedOnly')}</Typography>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label={t('adminStatisticsPage.totalSales')} value={formatPrice(Number(sales))} />
                <StatCard label={t('adminStatisticsPage.customers')} value={String(customers)} />
                <StatCard label={t('adminStatisticsPage.averageSale')} value={formatPrice(Number(average_sale))} />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
                <Panel title={t(perDay ? 'adminStatisticsPage.salesPerDay' : 'adminStatisticsPage.salesPerMonth')} className="lg:col-span-2">
                    <TimelineChart
                        label={t('adminStatisticsPage.sales')}
                        dates={dates}
                        values={valuesOf((point) => Number(point.sales))}
                        formatValue={formatPrice}
                        formatTick={(value) => `${getSettings().currency_symbol}${COMPACT_NUMBER_FORMAT.format(value)}`}
                    />
                </Panel>
                <Panel title={t('adminStatisticsPage.topPhotos')}><TopPhotos photos={top_photos} /></Panel>
            </div>
        </>
    );
}

/** Year and month selects, with only the ones that have orders. */
function PeriodFilter({ months, value: { year, month }, onChange }: PeriodFilterProps) {
    const { t, i18n } = useTranslation();
    const years = [...new Set(months.map((item) => item.slice(0, 4)))].reverse();
    // Each field shows its "all" option, which has an empty value.
    const slotProps = { select: { displayEmpty: true }, inputLabel: { shrink: true } };

    return (
        <Paper className="flex w-full gap-4 self-center rounded-lg p-4 shadow-md sm:w-auto">
            <TextField
                select
                label={t('adminStatisticsPage.year')}
                size="small"
                value={year}
                // Keep the month when the new year also has it.
                onChange={({ target }) => onChange({ year: target.value, month: months.includes(`${target.value}-${month}`) ? month : '' })}
                slotProps={slotProps}
                className="grow sm:w-40"
            >
                <MenuItem value="">{t('adminStatisticsPage.allYears')}</MenuItem>
                {years.map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
            </TextField>
            <TextField
                select
                label={t('adminStatisticsPage.month')}
                size="small"
                disabled={!year}
                value={month}
                onChange={({ target }) => onChange({ year, month: target.value })}
                slotProps={slotProps}
                className="grow sm:w-40"
            >
                <MenuItem value="">{t('adminStatisticsPage.allMonths')}</MenuItem>
                {months.filter((item) => year && item.startsWith(year)).map((item) => (
                    <MenuItem key={item} value={item.slice(5)}>{formatDate(`${item}-01`, { month: 'long' }, i18n.resolvedLanguage)}</MenuItem>
                ))}
            </TextField>
        </Paper>
    );
}

/** Order and sales figures. */
function AdminStatistics() {
    const { t, i18n } = useTranslation();
    const [period, setPeriod] = useState<StatisticsPeriod>({ year: '', month: '' });
    // Keeps the period it belongs to, as the previous one stays visible while loading.
    const [loaded, setLoaded] = useState<{ period: StatisticsPeriod; statistics: Statistics } | null>(null);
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
                    setError(errorMessage(data, i18n.t('adminStatisticsPage.loadError')));
                }
            })
            .catch(() => {
                if (!stale) setError(i18n.t('adminStatisticsPage.loadError'));
            });
        return () => {
            stale = true;
        };
    }, [period, i18n]);

    return (
        <div className="flex w-full max-w-7xl flex-col gap-4">
            <Typography variant="h4" component="h1" className="text-center">{t('adminStatisticsPage.title')}</Typography>
            {loaded && <PeriodFilter months={loaded.statistics.months} value={period} onChange={setPeriod} />}
            {error && <Alert severity="error">{error}</Alert>}
            {!loaded && !error && <CircularProgress className="self-center" />}
            {/* Hidden after an error, so that old figures are not read as the selected period. */}
            {loaded && !error && <StatisticsContent {...loaded} />}
        </div>
    );
}

export default AdminStatistics;

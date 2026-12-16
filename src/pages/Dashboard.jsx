import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, Clock, Minus, ScanLine, SlidersHorizontal, Undo2 } from 'lucide-react'

import { useGetDashboardQuery } from '../../features/reports/reportsApi'
import { useGetMyJobsQuery } from '../../features/dispatch/dispatchApi'
import usePermission from '../hooks/usePermission'
import { formatDateTime, money } from '../lib/download'
import { todayISO } from '../lib/sales'
import { CHROME, SERIES, STATUS, countText, monthLabel, monthLong, percent, rupeesCompact } from '../lib/charts'
import {
  DEFAULT_PRESET, change, dayLabel, dayLong, loadLayout, monthRange, periodText, presetRange, saveLayout, validPeriod,
} from '../lib/dashboard'
import ChartCard from '../componenets/charts/ChartCard'
import ColumnChart from '../componenets/charts/ColumnChart'
import LineChart from '../componenets/charts/LineChart'
import MeterList from '../componenets/charts/MeterList'
import RankedBars from '../componenets/charts/RankedBars'
import SegmentedBar from '../componenets/charts/SegmentedBar'
import PeriodPicker from '../componenets/dashboard/PeriodPicker'
import CustomizeModal from '../componenets/dashboard/CustomizeModal'

// Where our machines are: status -> 6 parts (each part always has its own colour, whatever the counts)
const FLEET = [
  { key: 'stock', label: 'In stock', statuses: ['in_stock'], color: SERIES[0], to: '/stock?status=in_stock' },
  { key: 'demo', label: 'On demo', statuses: ['on_demo'], color: SERIES[1], to: '/demos' },
  { key: 'standby', label: 'On standby', statuses: ['on_standby'], color: SERIES[2], to: '/standby' },
  { key: 'emergency', label: 'On emergency', statuses: ['on_emergency'], color: SERIES[3], to: '/emergencies' },
  { key: 'repair', label: 'Under repair / at vendor', statuses: ['under_repair', 'with_vendor'], color: SERIES[4], to: '/stock?status=under_repair' },
  { key: 'moving', label: 'Reserved / on the move / to check', statuses: null, color: SERIES[5], to: '/dispatches' },
]

const plural = (n, word) => `${countText(n)} ${word}${Number(n) === 1 ? '' : 's'}`

// A one-number tile. With `to`, a click opens the list.
function Tile({ label, value, to, hint }) {
  const body = (
    <>
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </>
  )
  return to ? (
    <Link to={to} className="card block p-4 transition hover:border-slate-300 hover:shadow-sm">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  )
}

/**
 * The period's number + the change from the same number of days before. better = 'up' (more is good, e.g. sales) / 'down'
 * (less is good, e.g. repairs booked). An arrow and a written % with the colour, never colour alone.
 */
function KpiCard({ label, value, now, before, beforeText, better = 'up', to, prevText }) {
  const pct = change(now, before)
  let tone = 'text-slate-500'
  let style
  let Icon = Minus
  let text = 'No change'
  if (pct === null) text = 'None either time'
  else if (pct === 'new') { text = 'New (was 0)'; Icon = ArrowUpRight }
  else if (pct !== 0) {
    Icon = pct > 0 ? ArrowUpRight : ArrowDownRight
    text = `${pct > 0 ? '+' : ''}${pct}%`
    const good = better === 'up' ? pct > 0 : pct < 0
    style = { color: good ? 'var(--delta-up)' : 'var(--delta-down)' }
    tone = 'font-semibold'
  }
  const body = (
    <>
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 text-xs" title={prevText}>
        <span className={`inline-flex items-center gap-0.5 ${tone}`} style={style}>
          <Icon size={14} aria-hidden /> {text}
        </span>
        <span className="text-slate-400">vs {beforeText ?? countText(before)} before</span>
      </div>
    </>
  )
  return to ? (
    <Link to={to} className="card block p-4 transition hover:border-slate-300 hover:shadow-sm">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  )
}

// "Needs attention" tile: the status colour only on the icon, with a written label
function AttentionTile({ label, value, to, level = 'critical', tag }) {
  const Icon = level === 'critical' ? AlertTriangle : Clock
  return (
    <Link to={to} className="card flex items-start gap-3 p-4 transition hover:border-slate-300 hover:shadow-sm">
      <Icon size={18} className="mt-0.5 shrink-0" style={{ color: STATUS[level] }} aria-hidden />
      <div>
        <div className="text-2xl font-semibold text-slate-900">{value}</div>
        <div className="text-xs text-slate-600">{label}</div>
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{tag ?? (level === 'critical' ? 'Overdue' : 'To do')}</div>
      </div>
    </Link>
  )
}

function Section({ title, subtitle, action, busy = false, children }) {
  return (
    <section className={`transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy || undefined}>
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'

export default function DashboardPage() {
  const user = useSelector((state) => state.auth.user)
  const { can } = usePermission()
  const today = todayISO()

  // Period in the URL (?from=&to=): the same days after a refresh / back button / shared link
  const [params, setParams] = useSearchParams()
  const [from, to] = validPeriod(params.get('from'), params.get('to'), today)
    ? [params.get('from'), params.get('to')]
    : presetRange(DEFAULT_PRESET, today)
  const setPeriod = (f, t) => setParams({ from: f, to: t })

  const [layout, setLayout] = useState(() => loadLayout(user?.id))
  const [customizing, setCustomizing] = useState(false)

  const { data, isLoading, isError, isFetching, refetch } = useGetDashboardQuery({ from, to }, { refetchOnMountOrArgChange: 60 })
  const d = data?.data

  // Staff (who cannot see the dispatch list) get counts of their own work: deliveries, pickups, done today
  const staffView = Boolean(d) && !d.dispatches
  const { data: jobsData } = useGetMyJobsQuery(undefined, { skip: !staffView })
  const jobs = jobsData?.data ?? []
  const openJobs = jobs.filter((j) => j.status === 'pending' || j.status === 'in_transit')
  const myDeliveries = openJobs.filter((j) => j.direction === 'deliver').length
  const myPickups = openJobs.filter((j) => j.direction === 'pickup').length
  const doneToday = jobs.filter((j) => j.status === 'delivered').length

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !d) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load the dashboard.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  // The server's period (labels follow it even while old data shows and new data loads)
  const p = d.period
  const shown = periodText(p.from, p.to)
  const prevText = `Before = ${periodText(p.prev_from, p.prev_to)}`
  const daily = p.bucket === 'day'
  const busy = isFetching
  const bucketLabel = (key, i) => (daily ? dayLabel(key, i === 0) : monthLabel(key, i === 0))
  const bucketLong = (key) => (daily ? dayLong(key) : monthLong(key))
  // Column / point click: zoom into that day (or month)
  const canDrill = p.from !== p.to
  const drill = (key) => (daily ? setPeriod(key, key) : setPeriod(...monthRange(key, today)))
  const drillHint = daily ? 'see this day' : 'see this month day by day'

  // ---- Needs attention: what is late or still to do (only those above 0)
  const attention = [
    d.demos && { label: 'Demos overdue', value: d.demos.overdue, to: '/demos?state=overdue' },
    d.emergencies && { label: 'Emergencies overdue', value: d.emergencies.overdue, to: '/emergencies?state=overdue' },
    d.standby && { label: 'Standby overdue', value: d.standby.overdue, to: '/standby' },
    d.repairs && { label: 'Vendor repairs overdue', value: d.repairs.vendor_overdue, to: '/vendor-repairs?state=overdue' },
    d.low_stock && { label: 'Accessories low', value: d.low_stock.length, to: '/stock?tab=accessories', tag: 'Reorder' },
    d.repairs && { label: 'Repairs needing standby', value: d.repairs.standby_needed, to: '/standby/new', level: 'warning' },
    d.dispatches && { label: 'Pickups to do', value: d.dispatches.pickups_pending, to: '/dispatches', level: 'warning' },
    d.dispatches && { label: 'To receive / check', value: d.dispatches.to_receive, to: '/scan', level: 'warning' },
    d.sales && { label: 'Sales to dispatch', value: d.sales.to_dispatch, to: '/sales?status=open', level: 'warning' },
    d.demos && { label: 'Demos ending soon', value: d.demos.ending_soon, to: '/demos?state=ending_soon', level: 'warning' },
  ].filter((a) => a && a.value > 0)
  const canSeeAttention = Boolean(d.demos || d.emergencies || d.standby || d.repairs || d.dispatches || d.sales || d.low_stock)

  // ---- Sales
  const s = d.sales
  const withMoney = s?.period_total !== undefined
  const trend = s?.trend ?? []
  const salesBars = trend.map((m, i) => ({
    key: m.key,
    label: bucketLabel(m.key, i),
    long: bucketLong(m.key),
    value: withMoney ? Number(m.total) : m.count,
    tip: withMoney ? `${money(m.total)} · ${plural(m.count, 'invoice')}` : plural(m.count, 'invoice'),
  }))

  // ---- Summary: this period vs the same number of days before
  const kpis = [
    s && withMoney && { label: 'Sales (incl. GST)', value: rupeesCompact(s.period_total), now: Number(s.period_total), before: Number(s.prev.total), beforeText: rupeesCompact(s.prev.total), to: '/sales' },
    s && { label: 'Tax invoices', value: countText(s.period_count), now: s.period_count, before: s.prev.count, to: '/sales' },
    s && { label: 'Machines sold', value: countText(s.period_units), now: s.period_units, before: s.prev.units, to: '/sales' },
    d.demos && { label: 'Demos given', value: countText(d.demos.period_given), now: d.demos.period_given, before: d.demos.prev.given, to: '/demos' },
    d.demos && { label: 'Demos bought', value: countText(d.demos.period_converted), now: d.demos.period_converted, before: d.demos.prev.converted, to: '/demos' },
    d.repairs && { label: 'Repairs booked', value: countText(d.repairs.period_opened), now: d.repairs.period_opened, before: d.repairs.prev.opened, better: 'down', to: '/repairs' },
    d.repairs && { label: 'Repairs finished', value: countText(d.repairs.period_closed), now: d.repairs.period_closed, before: d.repairs.prev.closed, to: '/repairs' },
    d.dispatches && { label: 'Deliveries done', value: countText(d.dispatches.period_deliveries), now: d.dispatches.period_deliveries, before: d.dispatches.prev.deliveries, to: '/dispatches' },
    d.dispatches && { label: 'Pickups done', value: countText(d.dispatches.period_pickups), now: d.dispatches.period_pickups, before: d.dispatches.prev.pickups, to: '/dispatches' },
  ].filter(Boolean)

  // ---- Work day by day: one scale (all counts), at most 3 lines
  const activity = [
    d.demos && { key: 'demos', name: 'Demos', rows: d.demos.trend, value: (r) => r.count },
    d.repairs && { key: 'repairs', name: 'Repairs', rows: d.repairs.trend, value: (r) => r.opened },
    d.dispatches && { key: 'deliveries', name: 'Deliveries', rows: d.dispatches.trend, value: (r) => r.count },
  ].filter(Boolean)
  const activityKeys = activity[0]?.rows.map((r) => r.key) ?? []

  // ---- Demo -> sale
  const demoEnded = d.demos ? d.demos.period_converted + d.demos.period_returned : 0
  const conversion = percent(d.demos?.period_converted ?? 0, demoEnded)

  // ---- Machines
  const byStatus = Object.fromEntries((d.units?.by_status ?? []).map((r) => [r.value, r.count]))
  const known = FLEET.flatMap((f) => f.statuses ?? [])
  const fleet = FLEET.map((f) => ({
    ...f,
    value: f.statuses
      ? f.statuses.reduce((sum, st) => sum + (byStatus[st] ?? 0), 0)
      : Object.entries(byStatus).filter(([st]) => !known.includes(st)).reduce((sum, [, c]) => sum + c, 0),
  }))

  // ---- Repairs
  const rm = d.repairs?.trend ?? []

  // ---- Each box: can this user see it, and what it shows
  const widgets = {
    my_work: {
      show: true,
      render: () => (
        <Section title="My work">
          <div className={grid}>
            <Tile label="My open jobs" value={d.my_jobs} to="/my-jobs" hint="Deliveries / pickups assigned to me" />
            {staffView && (
              <>
                <Tile label="Deliveries to do" value={myDeliveries} to="/my-jobs" />
                <Tile label="Pickups to do" value={myPickups} to="/my-jobs" />
                <Tile label="Done today" value={doneToday} to="/my-jobs" />
              </>
            )}
            {can('units.scan') && (
              <Link to="/scan" className="card flex items-start gap-3 p-4 transition hover:border-slate-300 hover:shadow-sm">
                <ScanLine size={18} className="mt-0.5 text-sky-700" aria-hidden />
                <div>
                  <div className="text-base font-semibold text-slate-900">Scan a machine</div>
                  <div className="text-xs text-slate-500">Check, receive or look up a unit by its label</div>
                </div>
              </Link>
            )}
            {d.dispatches && <Tile label="Out for delivery" value={d.dispatches.out_for_delivery} to="/dispatches" />}
          </div>
        </Section>
      ),
    },

    attention: {
      show: canSeeAttention,
      render: () => (
        <Section title="Needs attention" subtitle="Right now, whatever the period. Click any box to open the list.">
          {attention.length ? (
            <div className={grid}>
              {attention.map((a) => <AttentionTile key={a.label} {...a} />)}
            </div>
          ) : (
            <div className="card flex items-center gap-2 p-4 text-sm text-slate-700">
              <CheckCircle2 size={18} style={{ color: STATUS.good }} aria-hidden /> All clear: nothing overdue or waiting.
            </div>
          )}
        </Section>
      ),
    },

    summary: {
      show: kpis.length > 0,
      render: () => (
        <Section title={`Summary · ${shown}`} subtitle={`Compared with the ${plural(p.days, 'day')} before (${periodText(p.prev_from, p.prev_to)}).`} busy={busy}>
          <div className={grid}>
            {kpis.map((k) => <KpiCard key={k.label} {...k} prevText={prevText} />)}
          </div>
        </Section>
      ),
    },

    sales: {
      show: Boolean(s),
      render: () => (
        <Section title="Sales" subtitle={`Tax invoices, ${shown}`} busy={busy}>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="card flex flex-col justify-between p-5">
              <div>
                <div className="text-xs font-medium text-slate-500">{withMoney ? 'Sales in this period (incl. GST)' : 'Invoices in this period'}</div>
                <div className="mt-2 text-5xl font-semibold tracking-tight text-slate-900">
                  {withMoney ? rupeesCompact(s.period_total) : countText(s.period_count)}
                </div>
                <div className="mt-1 text-sm text-slate-600">
                  {withMoney && `${money(s.period_total)} · `}{plural(s.period_count, 'invoice')} · {plural(s.period_units, 'machine')}
                </div>
                {withMoney && (
                  <div className="mt-3 text-xs text-slate-500">
                    This month so far: <span className="font-medium text-slate-700">{money(s.this_month_total)}</span> ({plural(s.this_month_count, 'invoice')})
                  </div>
                )}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                <Link to="/amc?state=renewal_due" className="hover:underline">
                  <div className="text-2xl font-semibold text-slate-900">{s.warranty_expiring}</div>
                  <div className="text-xs text-slate-500">Warranties ending in 90 days</div>
                </Link>
                <Link to="/amc" className="hover:underline">
                  <div className="text-2xl font-semibold text-slate-900">{s.amc_expiring}</div>
                  <div className="text-xs text-slate-500">AMCs ending in 90 days</div>
                </Link>
              </div>
            </div>

            <ChartCard
              className="lg:col-span-2"
              title={`${withMoney ? 'Sales' : 'Invoices'} ${daily ? 'day by day' : 'by month'}`}
              subtitle={`${withMoney ? '₹ incl. GST' : 'Number of tax invoices'}${canDrill ? ` · click a ${daily ? 'day' : 'month'} to zoom in` : ''}`}
              busy={busy}
              table={{
                columns: withMoney ? [daily ? 'Day' : 'Month', 'Invoices', 'Sales (₹)'] : [daily ? 'Day' : 'Month', 'Invoices'],
                rows: trend.map((m) => (withMoney ? [bucketLong(m.key), m.count, money(m.total)] : [bucketLong(m.key), m.count])),
              }}
            >
              <ColumnChart
                data={salesBars}
                valueText={withMoney ? rupeesCompact : countText}
                name={withMoney ? 'Sales' : 'Invoices'}
                onSelect={canDrill ? (b) => drill(b.key) : undefined}
                selectHint={drillHint}
              />
            </ChartCard>
          </div>
        </Section>
      ),
    },

    activity: {
      show: activity.length > 0,
      render: () => (
        <Section title="Day-by-day activity" subtitle={`What the team did, ${shown}`} busy={busy}>
          <ChartCard
            title={`Demos given, repairs booked and deliveries done ${daily ? 'per day' : 'per month'}`}
            subtitle={canDrill ? `Click a ${daily ? 'day' : 'month'} to zoom in.` : undefined}
            busy={busy}
            table={{
              columns: [daily ? 'Day' : 'Month', ...activity.map((a) => a.name)],
              rows: activityKeys.map((k, i) => [bucketLong(k), ...activity.map((a) => a.value(a.rows[i]))]),
            }}
          >
            <LineChart
              labels={activityKeys.map((k, i) => bucketLabel(k, i))}
              long={activityKeys.map(bucketLong)}
              series={activity.map((a, i) => ({ key: a.key, name: a.name, color: SERIES[i], values: a.rows.map(a.value) }))}
              onSelect={canDrill ? (i) => drill(activityKeys[i]) : undefined}
              selectHint={drillHint}
            />
          </ChartCard>
        </Section>
      ),
    },

    breakdown: {
      show: Boolean(s || d.demos),
      render: () => (
        <Section title="Who bought what" subtitle={shown} busy={busy}>
          <div className="grid gap-3 lg:grid-cols-3">
            {s && (
              <ChartCard
                title="Top hospitals"
                subtitle={withMoney ? 'By sales value' : 'By invoices'}
                table={{
                  columns: withMoney ? ['Hospital', 'Invoices', 'Sales (₹)'] : ['Hospital', 'Invoices'],
                  rows: s.top_hospitals.map((h) => (withMoney ? [h.hospital, h.count, money(h.total)] : [h.hospital, h.count])),
                }}
              >
                {s.top_hospitals.length ? (
                  <RankedBars
                    rows={s.top_hospitals.map((h) => ({
                      key: h.hospital_id ?? h.hospital,
                      label: h.hospital,
                      value: withMoney ? Number(h.total) : h.count,
                      text: withMoney ? rupeesCompact(h.total) : countText(h.count),
                      tip: plural(h.count, 'invoice'),
                      to: h.hospital_id ? `/sales?hospital_id=${h.hospital_id}` : undefined,
                    }))}
                  />
                ) : (
                  <p className="py-6 text-center text-sm text-slate-500">No sale in this period.</p>
                )}
              </ChartCard>
            )}
            {s && (
              <ChartCard title="Top products" subtitle="Quantity sold" table={{ columns: ['Product', 'Qty sold'], rows: s.top_products.map((x) => [x.product, x.qty]) }}>
                {s.top_products.length ? (
                  <RankedBars rows={s.top_products.map((x) => ({ key: x.product_id, label: x.product, value: x.qty, text: countText(x.qty) }))} />
                ) : (
                  <p className="py-6 text-center text-sm text-slate-500">Nothing sold in this period.</p>
                )}
              </ChartCard>
            )}
            {d.demos && (
              <ChartCard title="Demo to sale" subtitle="Demos that ended in this period">
                {demoEnded === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">No demo ended in this period.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="text-4xl font-semibold text-slate-900">{conversion}%</div>
                    <div className="h-2 rounded-full" style={{ background: CHROME.track }} role="meter" aria-valuenow={conversion} aria-valuemin={0} aria-valuemax={100} aria-label="Demo to sale">
                      <div className="h-2 rounded-full" style={{ width: `${conversion}%`, background: SERIES[0] }} />
                    </div>
                    <p className="text-sm text-slate-600">
                      {d.demos.period_converted} of {demoEnded} demos were bought; {d.demos.period_returned} came back.
                    </p>
                  </div>
                )}
                <p className="mt-3 text-xs text-slate-500">Now: {d.demos.active} demos active, {d.demos.ending_soon} ending soon.</p>
              </ChartCard>
            )}
          </div>
        </Section>
      ),
    },

    recent: {
      show: Boolean(d.recent),
      render: () => (
        <Section
          title="Latest machine movements"
          subtitle={`Newest first, ${shown}. Click one to open the machine.`}
          busy={busy}
          action={can('reports.view') && <Link to="/reports" className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">All reports <ArrowRight size={13} /></Link>}
        >
          <div className="card divide-y divide-slate-100">
            {d.recent.length === 0 && <p className="p-4 text-sm text-slate-500">No machine moved in this period.</p>}
            {d.recent.map((e) => (
              <Link key={e.id} to={`/units/${e.unit_id}`} className="flex flex-col gap-0.5 px-4 py-2.5 text-sm hover:bg-slate-50 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
                <span className="shrink-0 text-xs text-slate-500 sm:w-36">{formatDateTime(e.at)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-slate-900">{e.serial_no}</span>
                  <span className="text-slate-500"> · {e.product}</span>
                  {e.place && <span className="text-slate-500"> · {e.place}</span>}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                  {e.is_reversal && <Undo2 size={13} className="text-amber-700" aria-label="Undone" />}
                  {e.from ?? 'New'} <ArrowRight size={12} aria-hidden /> <span className="font-medium text-slate-800">{e.to}</span>
                </span>
                <span className="w-full text-xs text-slate-400 sm:w-auto">
                  {[e.movement?.label, e.by && `by ${e.by}`].filter(Boolean).join(' · ')}
                </span>
              </Link>
            ))}
          </div>
        </Section>
      ),
    },

    machines: {
      show: Boolean(d.units),
      render: () => (
        <Section title="Our machines" subtitle={`${d.units.own_total} own units, right now. Click a colour to open that list.`}>
          <div className="grid gap-3 lg:grid-cols-3">
            <ChartCard
              className="lg:col-span-2"
              title="Where our machines are now"
              table={{ columns: ['Where', 'Units', 'Share'], rows: fleet.map((f) => [f.label, f.value, `${percent(f.value, d.units.own_total)}%`]) }}
            >
              <SegmentedBar parts={fleet} />
            </ChartCard>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Tile label="Ready to send (in stock)" value={d.units.own_in_stock} to="/stock?status=in_stock" />
              <Tile label="Customer machines with us" value={d.units.repair_stock} to="/stock?tab=repair" hint="Repair stock" />
            </div>
          </div>
        </Section>
      ),
    },

    repairs: {
      show: Boolean(d.repairs),
      render: () => (
        <Section title="Repairs" subtitle={`Repair jobs, ${shown}`} busy={busy}>
          <div className="grid gap-3 lg:grid-cols-3">
            <ChartCard
              className="lg:col-span-2"
              title="Repair jobs booked vs finished"
              subtitle="Finished = every machine back with the customer. Booked above finished means work is piling up."
              busy={busy}
              table={{ columns: [daily ? 'Day' : 'Month', 'Booked', 'Finished'], rows: rm.map((m) => [bucketLong(m.key), m.opened, m.closed]) }}
            >
              <LineChart
                labels={rm.map((m, i) => bucketLabel(m.key, i))}
                long={rm.map((m) => bucketLong(m.key))}
                series={[
                  { key: 'opened', name: 'Booked', color: SERIES[0], values: rm.map((m) => m.opened) },
                  { key: 'closed', name: 'Finished', color: SERIES[1], values: rm.map((m) => m.closed) },
                ]}
                onSelect={canDrill ? (i) => drill(rm[i].key) : undefined}
                selectHint={drillHint}
              />
            </ChartCard>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Tile label="Repair jobs open" value={d.repairs.open} to="/repairs?status=open" />
              <Tile label="At vendors" value={d.repairs.vendor_pending} to="/vendor-repairs" />
            </div>
          </div>
        </Section>
      ),
    },

    out_free: {
      show: Boolean(d.emergencies || d.standby),
      render: () => (
        <Section title="Out with hospitals (free)" subtitle="Right now.">
          <div className={grid}>
            {d.standby && <Tile label="Standby cases open" value={d.standby.open_cases} to="/standby" hint={`${d.standby.units_out} standby units out`} />}
            {d.emergencies && <Tile label="Emergency units out" value={d.emergencies.units_out} to="/emergencies" hint={`${d.emergencies.active} emergencies active`} />}
          </div>
        </Section>
      ),
    },

    low_stock: {
      show: Boolean(d.low_stock),
      render: () => (
        <Section title="Accessories at or below reorder level" subtitle="Bar = stock on hand against the reorder level.">
          <div className="card p-4">
            {d.low_stock.length ? (
              <MeterList
                rows={d.low_stock.map((x) => ({
                  key: x.product_id,
                  label: x.product,
                  value: x.qty_on_hand,
                  max: x.reorder_level,
                  text: `${x.qty_on_hand} / ${x.reorder_level}`,
                  to: '/stock?tab=accessories',
                }))}
                fill={STATUS.critical}
                track={CHROME.trackCritical}
                statusIcon={<AlertTriangle size={14} style={{ color: STATUS.critical }} aria-hidden />}
                statusLabel="Low"
              />
            ) : (
              <p className="flex items-center gap-2 text-sm text-slate-700">
                <CheckCircle2 size={18} style={{ color: STATUS.good }} aria-hidden /> Every accessory is above its reorder level.
              </p>
            )}
          </div>
        </Section>
      ),
    },
  }

  const available = layout.order.filter((id) => widgets[id]?.show)
  const visible = available.filter((id) => !layout.hidden.includes(id))
  const periodMatters = Boolean(d.sales || d.repairs || d.demos || d.dispatches || d.recent)

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Welcome, {user.name}</h1>
            <p className="text-sm text-slate-500">What needs attention today, and how the business is doing.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm inline-flex items-center gap-1.5" onClick={() => setCustomizing(true)}>
            <SlidersHorizontal size={14} aria-hidden /> Customize
          </button>
        </div>
        {periodMatters && <PeriodPicker key={`${from}_${to}`} from={from} to={to} onChange={setPeriod} busy={busy} />}
      </div>

      {visible.map((id) => <div key={id}>{widgets[id].render()}</div>)}

      {visible.length === 0 && (
        <div className="card p-6 text-center text-sm text-slate-500">
          Every box is hidden. <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => setCustomizing(true)}>Customize</button> to show them again.
        </div>
      )}

      {customizing && (
        <CustomizeModal
          layout={layout}
          available={available}
          onClose={() => setCustomizing(false)}
          onSave={(next) => {
            setLayout(next)
            saveLayout(user?.id, next)
            setCustomizing(false)
          }}
        />
      )}
    </div>
  )
}

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, Minus, Truck } from 'lucide-react'

import { useGetDashboardQuery } from '../../features/reports/reportsApi'
import { useGetMyJobsQuery } from '../../features/dispatch/dispatchApi'
import usePermission from '../hooks/usePermission'
import useQuickLinks from '../hooks/useQuickLinks'
import { money } from '../lib/download'
import { todayISO } from '../lib/sales'
import { CHROME, SERIES, STATUS, countText, monthLabel, monthLong, percent, rupeesCompact } from '../lib/charts'
import { DEFAULT_PRESET, change, dayLabel, dayLong, monthRange, periodText, presetRange, validPeriod } from '../lib/dashboard'
import ChartCard from '../componenets/charts/ChartCard'
import ColumnChart from '../componenets/charts/ColumnChart'
import RankedBars from '../componenets/charts/RankedBars'
import SegmentedBar from '../componenets/charts/SegmentedBar'
import PeriodPicker from '../componenets/dashboard/PeriodPicker'
import QuickLinks from '../componenets/dashboard/QuickLinks'
import TrackMachine from '../componenets/dashboard/TrackMachine'
import MachinesOutModal from '../componenets/dashboard/MachinesOutModal'

// The home page in 4 parts: 1 quick links (inward / outward), 2 track a machine by serial, 3 what needs attention now,
// 4 business insights for a period (super admin only).

// Where our machines are: status -> 6 parts (each part always has its own colour, whatever the counts)
const FLEET = [
  { key: 'stock', label: 'In stock', statuses: ['in_stock'], color: SERIES[0], to: '/stock?status=in_stock' },
  { key: 'demo', label: 'On demo', statuses: ['on_demo'], color: SERIES[1], to: '/demos' },
  { key: 'standby', label: 'On standby', statuses: ['on_standby'], color: SERIES[2], to: '/standby' },
  { key: 'emergency', label: 'On emergency', statuses: ['on_emergency'], color: SERIES[3], to: '/emergencies' },
  { key: 'repair', label: 'Under repair / at vendor', statuses: ['under_repair', 'with_vendor'], color: SERIES[4], to: '/stock?status=under_repair' },
  { key: 'moving', label: 'Reserved / on the move / to check', statuses: null, color: SERIES[5], to: '/dispatches' },
]

const OUT_PARTS = [
  ['demo', 'on demo'], ['standby', 'on standby'], ['emergency', 'on emergency'], ['vendor', 'at vendors'],
]

const plural = (n, word) => `${countText(n)} ${word}${Number(n) === 1 ? '' : 's'}`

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
  return (
    <Link to={to} className="card block p-4 transition hover:border-slate-300 hover:shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 text-xs" title={prevText}>
        <span className={`inline-flex items-center gap-0.5 ${tone}`} style={style}>
          <Icon size={14} aria-hidden /> {text}
        </span>
        <span className="text-slate-400">vs {beforeText ?? countText(before)} before</span>
      </div>
    </Link>
  )
}

// One "needs attention" box: the status colour only on the icon, with a written tag. A link, or a button (opens a list here).
const LEVELS = {
  critical: { icon: AlertTriangle, color: STATUS.critical, tag: 'Overdue' },
  warning: { icon: Clock, color: STATUS.warning, tag: 'To do' },
  info: { icon: Truck, color: 'var(--color-brand-600)', tag: 'Right now' },
}

function AlertTile({ label, value, hint, to, onClick, level = 'critical', tag }) {
  const { icon: Icon, color, tag: defaultTag } = LEVELS[level]
  const body = (
    <>
      <Icon size={18} className="mt-0.5 shrink-0" style={{ color }} aria-hidden />
      <div className="min-w-0">
        <div className="text-2xl font-semibold text-slate-900">{value}</div>
        <div className="text-xs text-slate-600">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{tag ?? defaultTag}</div>
      </div>
    </>
  )
  const cls = 'card flex w-full items-start gap-3 p-4 text-left transition hover:border-slate-300 hover:shadow-sm'
  return onClick
    ? <button type="button" onClick={onClick} className={cls}>{body}</button>
    : <Link to={to} className={cls}>{body}</Link>
}

function Section({ number, title, subtitle, action, busy = false, children }) {
  return (
    <section className={`transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy || undefined}>
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[11px] text-slate-600" aria-hidden>{number}</span>
            {title}
          </h2>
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
  const { can, isSuperAdmin } = usePermission()
  const today = todayISO()
  const quickGroups = useQuickLinks()
  const [outView, setOutView] = useState(null)

  // Period in the URL (?from=&to=): the same days after a refresh / back button / shared link
  const [params, setParams] = useSearchParams()
  const [from, to] = validPeriod(params.get('from'), params.get('to'), today)
    ? [params.get('from'), params.get('to')]
    : presetRange(DEFAULT_PRESET, today)
  const setPeriod = (f, t) => setParams({ from: f, to: t })

  const { data, isLoading, isError, isFetching, refetch } = useGetDashboardQuery({ from, to }, { refetchOnMountOrArgChange: 60 })
  const d = data?.data

  // Staff (who cannot see the dispatch list) get counts of their own work
  const staffView = Boolean(d) && !d.dispatches
  const { data: jobsData } = useGetMyJobsQuery(undefined, { skip: !staffView })
  const openJobs = (jobsData?.data ?? []).filter((j) => j.status === 'pending' || j.status === 'in_transit')

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !d) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load the dashboard.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  // ---- Part 3: needs attention (right now, whatever the period)
  const out = d.out
  const openOut = (kind = 'all', overdue = false) => setOutView({ kind, overdue })
  // An overdue box opens the list of those machines here (needs units.view), else the module's list
  const overdueTarget = (kind, to) => (out ? { onClick: () => openOut(kind, true) } : { to })
  const outHint = out && OUT_PARTS.filter(([k]) => out[k] > 0).map(([k, text]) => `${out[k]} ${text}`).join(' · ')

  const alerts = [
    out && { label: 'Machines out', value: out.total, onClick: () => openOut(), level: 'info', tag: out.overdue ? `${out.overdue} overdue · click to see` : 'Click to see which', hint: outHint, always: true },
    d.demos && { label: 'Demos overdue', value: d.demos.overdue, ...overdueTarget('demo', '/demos?state=overdue') },
    d.emergencies && { label: 'Emergencies overdue', value: d.emergencies.overdue, ...overdueTarget('emergency', '/emergencies?state=overdue') },
    d.standby && { label: 'Standby overdue', value: d.standby.overdue, ...overdueTarget('standby', '/standby') },
    d.repairs && { label: 'Vendor repairs overdue', value: d.repairs.vendor_overdue, ...overdueTarget('vendor', '/vendor-repairs?state=overdue') },
    d.my_jobs > 0 && { label: 'My open jobs', value: d.my_jobs, to: '/my-jobs', level: 'warning', hint: staffView ? `${openJobs.filter((j) => j.direction === 'deliver').length} deliveries · ${openJobs.filter((j) => j.direction === 'pickup').length} pickups` : undefined },
    d.dispatches && { label: 'Pickups to do', value: d.dispatches.pickups_pending, to: '/dispatches', level: 'warning' },
    d.dispatches && { label: 'To receive / check at the office', value: d.dispatches.to_receive, to: '/scan', level: 'warning' },
    d.sales && { label: 'Sales to dispatch', value: d.sales.to_dispatch, to: '/sales?status=open', level: 'warning' },
    d.sales && { label: 'Sales without a bill', value: d.sales.bills_pending, to: '/sales?bill=pending', level: 'info', tag: 'Make the bill when needed' },
    d.repairs && { label: 'Repairs needing standby', value: d.repairs.standby_needed, to: '/standby/new', level: 'warning' },
    d.demos && { label: 'Demos ending soon', value: d.demos.ending_soon, to: '/demos?state=ending_soon', level: 'warning' },
    d.low_stock && { label: 'Stock to reorder', value: d.low_stock.length, to: '/stock?tab=low', level: 'warning', tag: 'Reorder' },
    d.sales && { label: 'Warranties ending in 90 days', value: d.sales.warranty_expiring, to: '/amc?state=renewal_due', level: 'warning', tag: 'Renewal chance' },
    d.sales && { label: 'AMCs ending in 90 days', value: d.sales.amc_expiring, to: '/amc', level: 'warning', tag: 'Renewal chance' },
  ].filter((a) => a && (a.always || a.value > 0))
  const onlyInfo = alerts.every((a) => a.level === 'info')

  // ---- Part 4: insights for the period
  // Business insights: super admin only (the server sends these numbers to the super admin only)
  const ins = isSuperAdmin ? d : {}
  const p = d.period
  const shown = periodText(p.from, p.to)
  const prevText = `Before = ${periodText(p.prev_from, p.prev_to)}`
  const daily = p.bucket === 'day'
  const busy = isFetching
  const bucketLabel = (key, i) => (daily ? dayLabel(key, i === 0) : monthLabel(key, i === 0))
  const bucketLong = (key) => (daily ? dayLong(key) : monthLong(key))
  const canDrill = p.from !== p.to
  const drill = (key) => (daily ? setPeriod(key, key) : setPeriod(...monthRange(key, today)))

  const s = ins.sales
  const withMoney = s?.period_total !== undefined
  const trend = s?.trend ?? []
  const salesBars = trend.map((m, i) => ({
    key: m.key,
    label: bucketLabel(m.key, i),
    long: bucketLong(m.key),
    value: withMoney ? Number(m.total) : m.count,
    tip: withMoney ? `${money(m.total)} · ${plural(m.count, 'sale')}` : plural(m.count, 'sale'),
  }))

  const kpis = [
    s && withMoney && { label: 'Sales (incl. GST)', value: rupeesCompact(s.period_total), now: Number(s.period_total), before: Number(s.prev.total), beforeText: rupeesCompact(s.prev.total), to: '/sales' },
    s && { label: 'Sales made', value: countText(s.period_count), now: s.period_count, before: s.prev.count, to: '/sales' },
    s && { label: 'Machines sold', value: countText(s.period_units), now: s.period_units, before: s.prev.units, to: '/sales' },
    ins.demos && { label: 'Demos given', value: countText(ins.demos.period_given), now: ins.demos.period_given, before: ins.demos.prev.given, to: '/demos' },
    ins.demos && { label: 'Demos bought', value: countText(ins.demos.period_converted), now: ins.demos.period_converted, before: ins.demos.prev.converted, to: '/demos' },
    ins.repairs && { label: 'Repairs booked', value: countText(ins.repairs.period_opened), now: ins.repairs.period_opened, before: ins.repairs.prev.opened, better: 'down', to: '/repairs' },
    ins.repairs && { label: 'Repairs finished', value: countText(ins.repairs.period_closed), now: ins.repairs.period_closed, before: ins.repairs.prev.closed, to: '/repairs' },
    ins.dispatches && { label: 'Deliveries done', value: countText(ins.dispatches.period_deliveries), now: ins.dispatches.period_deliveries, before: ins.dispatches.prev.deliveries, to: '/dispatches' },
  ].filter(Boolean)

  const demoEnded = ins.demos ? ins.demos.period_converted + ins.demos.period_returned : 0
  const conversion = percent(ins.demos?.period_converted ?? 0, demoEnded)

  const byStatus = Object.fromEntries((ins.units?.by_status ?? []).map((r) => [r.value, r.count]))
  const known = FLEET.flatMap((f) => f.statuses ?? [])
  const fleet = FLEET.map((f) => ({
    ...f,
    value: f.statuses
      ? f.statuses.reduce((sum, st) => sum + (byStatus[st] ?? 0), 0)
      : Object.entries(byStatus).filter(([st]) => !known.includes(st)).reduce((sum, [, c]) => sum + c, 0),
  }))

  const hasInsights = isSuperAdmin && (kpis.length > 0 || Boolean(s || ins.demos || ins.units))
  // Parts are numbered in the order they show (a user without a module simply has fewer)
  const parts = [quickGroups.length > 0 && 'quick', can('units.view') && 'track', 'attention', hasInsights && 'insights'].filter(Boolean)
  const num = (key) => parts.indexOf(key) + 1

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Welcome, {user.name}</h1>
        <p className="text-sm text-slate-500">Start a job, find a machine{isSuperAdmin ? ', see what needs attention and how the business is doing.' : ' and see what needs attention.'}</p>
      </div>

      {quickGroups.length > 0 && (
        <Section number={num('quick')} title="Quick links" subtitle="Click an icon to start a new entry.">
          <QuickLinks groups={quickGroups} />
        </Section>
      )}

      {can('units.view') && (
        <Section number={num('track')} title="Track a machine" subtitle="By serial number: where it is now, its warranty and its full history.">
          <TrackMachine />
        </Section>
      )}

      <Section number={num('attention')} title="Needs attention" subtitle="Right now, whatever the period. Click any box to see the details.">
        {alerts.length ? (
          <div className="space-y-3">
            <div className={grid}>
              {alerts.map((a) => <AlertTile key={a.label} {...a} />)}
            </div>
            {onlyInfo && (
              <div className="card flex items-center gap-2 p-4 text-sm text-slate-700">
                <CheckCircle2 size={18} style={{ color: STATUS.good }} aria-hidden /> Nothing overdue or waiting.
              </div>
            )}
          </div>
        ) : (
          <div className="card flex items-center gap-2 p-4 text-sm text-slate-700">
            <CheckCircle2 size={18} style={{ color: STATUS.good }} aria-hidden /> All clear: nothing overdue or waiting.
          </div>
        )}
      </Section>

      {hasInsights && (
        <Section number={num('insights')} title="Business insights" subtitle={`${shown}, compared with the ${plural(p.days, 'day')} before.`} busy={busy}>
          <div className="space-y-3">
            <PeriodPicker key={`${from}_${to}`} from={from} to={to} onChange={setPeriod} busy={busy} />

            {kpis.length > 0 && (
              <div className={grid}>
                {kpis.map((k) => <KpiCard key={k.label} {...k} prevText={prevText} />)}
              </div>
            )}

            {(s || ins.demos) && (
              <div className="grid gap-3 lg:grid-cols-3">
                {s && (
                  <ChartCard
                    className={ins.demos ? 'lg:col-span-2' : 'lg:col-span-3'}
                    title={`Sales ${daily ? 'day by day' : 'by month'}`}
                    subtitle={`${withMoney ? `₹ incl. GST · this month so far ${money(s.this_month_total)}` : 'Number of sales'}${canDrill ? ` · click a ${daily ? 'day' : 'month'} to zoom in` : ''}`}
                    busy={busy}
                    table={{
                      columns: withMoney ? [daily ? 'Day' : 'Month', 'Sales', 'Sales (₹)'] : [daily ? 'Day' : 'Month', 'Sales'],
                      rows: trend.map((m) => (withMoney ? [bucketLong(m.key), m.count, money(m.total)] : [bucketLong(m.key), m.count])),
                    }}
                  >
                    <ColumnChart
                      data={salesBars}
                      valueText={withMoney ? rupeesCompact : countText}
                      name={withMoney ? 'Sales' : 'Invoices'}
                      onSelect={canDrill ? (b) => drill(b.key) : undefined}
                      selectHint={daily ? 'see this day' : 'see this month day by day'}
                    />
                  </ChartCard>
                )}
                {ins.demos && (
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
                          {ins.demos.period_converted} of {demoEnded} demos were bought; {ins.demos.period_returned} came back.
                        </p>
                      </div>
                    )}
                    <p className="mt-3 text-xs text-slate-500">Now: {ins.demos.active} demos active, {ins.demos.ending_soon} ending soon.</p>
                  </ChartCard>
                )}
              </div>
            )}

            {(s || ins.units) && (
              <div className="grid gap-3 lg:grid-cols-3">
                {s && (
                  <ChartCard
                    title="Top hospitals"
                    subtitle={withMoney ? 'By sales value' : 'By number of sales'}
                    table={{
                      columns: withMoney ? ['Hospital', 'Sales', 'Sales (₹)'] : ['Hospital', 'Sales'],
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
                          tip: plural(h.count, 'sale'),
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
                {ins.units && (
                  <ChartCard
                    className={s ? '' : 'lg:col-span-3'}
                    title="Where our machines are now"
                    subtitle={`${ins.units.own_total} own units · ${ins.units.repair_stock} customer machines with us`}
                    table={{ columns: ['Where', 'Units', 'Share'], rows: fleet.map((f) => [f.label, f.value, `${percent(f.value, ins.units.own_total)}%`]) }}
                  >
                    <SegmentedBar parts={fleet} />
                  </ChartCard>
                )}
              </div>
            )}
          </div>
        </Section>
      )}

      {outView && (
        <MachinesOutModal initialKind={outView.kind} initialOverdue={outView.overdue} onClose={() => setOutView(null)} />
      )}
    </div>
  )
}

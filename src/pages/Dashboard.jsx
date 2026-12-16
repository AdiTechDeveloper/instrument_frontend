import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, ScanLine } from 'lucide-react'

import { useGetDashboardQuery } from '../../features/reports/reportsApi'
import { useGetMyJobsQuery } from '../../features/dispatch/dispatchApi'
import usePermission from '../hooks/usePermission'
import { money } from '../lib/download'
import { CHROME, SERIES, STATUS, countText, monthLabel, monthLong, percent, rupeesCompact } from '../lib/charts'
import ChartCard from '../componenets/charts/ChartCard'
import ColumnChart from '../componenets/charts/ColumnChart'
import LineChart from '../componenets/charts/LineChart'
import MeterList from '../componenets/charts/MeterList'
import RankedBars from '../componenets/charts/RankedBars'
import SegmentedBar from '../componenets/charts/SegmentedBar'

const PERIODS = [3, 6, 12]

// Hamari machines kahan hain: status -> 6 hisse (rang hamesha usi hisse ka, chahe gintee kuch bhi ho)
const FLEET = [
  { key: 'stock', label: 'In stock', statuses: ['in_stock'], color: SERIES[0], to: '/stock?status=in_stock' },
  { key: 'demo', label: 'On demo', statuses: ['on_demo'], color: SERIES[1], to: '/demos' },
  { key: 'standby', label: 'On standby', statuses: ['on_standby'], color: SERIES[2], to: '/standby' },
  { key: 'emergency', label: 'On emergency', statuses: ['on_emergency'], color: SERIES[3], to: '/emergencies' },
  { key: 'repair', label: 'Under repair / at vendor', statuses: ['under_repair', 'with_vendor'], color: SERIES[4], to: '/stock?status=under_repair' },
  { key: 'moving', label: 'Reserved / on the move / to check', statuses: null, color: SERIES[5], to: '/dispatches' },
]

// Ek number wala tile. to ho to click karke list par.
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

// "Dhyan do" wala tile: status ka rang sirf icon par, saath mein likha label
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

function Section({ title, subtitle, action, children }) {
  return (
    <section>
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
  const [months, setMonths] = useState(6)
  const { data, isLoading, isError, isFetching, refetch } = useGetDashboardQuery(months, { refetchOnMountOrArgChange: 60 })
  const d = data?.data
  const { can } = usePermission()

  // Staff (jinhe dispatch list nahi dikhti) ko apne kaam ki gintee: deliveries, pickups, aaj kya hua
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

  // ---- Dhyan do: jo der se pada hai ya karna baaki hai (sirf 0 se zyada wale)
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
  const withMoney = s?.monthly?.[0]?.total !== undefined
  const monthly = s?.monthly ?? []
  const salesValue = (m) => (withMoney ? Number(m.total) : m.count)
  const thisMonth = monthly[monthly.length - 1]
  const lastMonth = monthly[monthly.length - 2]
  const delta = thisMonth && lastMonth && salesValue(lastMonth) > 0 ? Math.round(((salesValue(thisMonth) - salesValue(lastMonth)) / salesValue(lastMonth)) * 100) : null
  const salesBars = monthly.map((m, i) => ({
    key: m.month,
    label: monthLabel(m.month, i === 0),
    long: monthLong(m.month),
    value: salesValue(m),
    tip: withMoney ? `${money(m.total)} · ${m.count} invoice${m.count === 1 ? '' : 's'}` : `${m.count} invoice${m.count === 1 ? '' : 's'}`,
  }))
  const periodText = `last ${months} months`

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
  const rm = d.repairs?.monthly ?? []

  const periodPicker = (
    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs" role="group" aria-label="Trend period">
      {PERIODS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => setMonths(p)}
          aria-pressed={months === p}
          className={`rounded-md px-3 py-1 ${months === p ? 'bg-slate-900 font-medium text-white' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {p} months
        </button>
      ))}
    </div>
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Welcome, {user.name}</h1>
          <p className="text-sm text-slate-500">What needs attention today, and how the business is doing.</p>
        </div>
        {(d.sales || d.repairs || d.demos) && (
          <div className="flex items-center gap-2 text-xs text-slate-500">Trends for {periodPicker}</div>
        )}
      </div>

      {/* Apna kaam */}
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

      {canSeeAttention && (
        <Section title="Needs attention" subtitle="Click any box to open the list.">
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
      )}

      {s && (
        <Section title="Sales" subtitle={`Tax invoices, ${periodText}`}>
          <div className={`grid gap-3 lg:grid-cols-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
            <div className="card flex flex-col justify-between p-5">
              <div>
                <div className="text-xs font-medium text-slate-500">{withMoney ? 'Sales this month (incl. GST)' : 'Invoices this month'}</div>
                <div className="mt-2 text-5xl font-semibold tracking-tight text-slate-900">
                  {withMoney ? rupeesCompact(s.this_month_total) : countText(s.this_month_count)}
                </div>
                {withMoney && <div className="mt-1 text-sm text-slate-600">{money(s.this_month_total)} · {s.this_month_count} invoices</div>}
                {delta !== null && (
                  <div className="mt-3 inline-flex items-center gap-1 text-sm" style={{ color: delta >= 0 ? '#006c10' : '#b91c1c' }}>
                    {delta >= 0 ? <ArrowUpRight size={16} aria-hidden /> : <ArrowDownRight size={16} aria-hidden />}
                    <span className="font-semibold">{delta >= 0 ? '+' : ''}{delta}%</span>
                    <span className="text-slate-500">vs {monthLong(lastMonth.month)} (this month so far)</span>
                  </div>
                )}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                <Link to="/reports" className="hover:underline">
                  <div className="text-2xl font-semibold text-slate-900">{s.warranty_expiring}</div>
                  <div className="text-xs text-slate-500">Warranties ending in 90 days</div>
                </Link>
                <Link to="/reports" className="hover:underline">
                  <div className="text-2xl font-semibold text-slate-900">{s.amc_expiring}</div>
                  <div className="text-xs text-slate-500">AMCs ending in 90 days</div>
                </Link>
              </div>
            </div>

            <ChartCard
              className="lg:col-span-2"
              title={withMoney ? 'Sales by month' : 'Invoices by month'}
              subtitle={withMoney ? '₹ incl. GST · hover a month for the invoice count' : 'Number of tax invoices'}
              busy={isFetching}
              table={{
                columns: withMoney ? ['Month', 'Invoices', 'Sales (₹)'] : ['Month', 'Invoices'],
                rows: monthly.map((m) => (withMoney ? [monthLong(m.month), m.count, money(m.total)] : [monthLong(m.month), m.count])),
              }}
            >
              <ColumnChart data={salesBars} valueText={withMoney ? rupeesCompact : countText} name={withMoney ? 'Sales' : 'Invoices'} />
            </ChartCard>
          </div>

          <div className={`mt-3 grid gap-3 lg:grid-cols-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
            <ChartCard
              title="Top hospitals"
              subtitle={withMoney ? `By sales value, ${periodText}` : `By invoices, ${periodText}`}
              table={{
                columns: withMoney ? ['Hospital', 'Invoices', 'Sales (₹)'] : ['Hospital', 'Invoices'],
                rows: s.top_hospitals.map((h) => (withMoney ? [h.hospital, h.count, money(h.total)] : [h.hospital, h.count])),
              }}
            >
              <RankedBars
                rows={s.top_hospitals.map((h) => ({
                  key: h.hospital_id ?? h.hospital,
                  label: h.hospital,
                  value: withMoney ? Number(h.total) : h.count,
                  text: withMoney ? rupeesCompact(h.total) : countText(h.count),
                  tip: `${h.count} invoice${h.count === 1 ? '' : 's'}`,
                  to: h.hospital_id ? `/sales?hospital_id=${h.hospital_id}` : undefined,
                }))}
              />
            </ChartCard>
            <ChartCard
              title="Top products"
              subtitle={`Quantity sold, ${periodText}`}
              table={{ columns: ['Product', 'Qty sold'], rows: s.top_products.map((p) => [p.product, p.qty]) }}
            >
              <RankedBars rows={s.top_products.map((p) => ({ key: p.product_id, label: p.product, value: p.qty, text: countText(p.qty) }))} />
            </ChartCard>
            {d.demos && (
              <ChartCard title="Demo to sale" subtitle={`Demos that ended in the ${periodText}`}>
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
                    <p className="text-xs text-slate-500">Now: {d.demos.active} demos active, {d.demos.ending_soon} ending soon.</p>
                  </div>
                )}
              </ChartCard>
            )}
          </div>
        </Section>
      )}

      {d.units && (
        <Section title="Our machines" subtitle={`${d.units.own_total} own units. Click a colour to open that list.`}>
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
      )}

      {d.repairs && (
        <Section title="Repairs" subtitle={`Repair jobs, ${periodText}`}>
          <div className={`grid gap-3 lg:grid-cols-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
            <ChartCard
              className="lg:col-span-2"
              title="Repair jobs booked vs finished"
              subtitle="Finished = every machine back with the customer. Booked above finished means work is piling up."
              busy={isFetching}
              table={{ columns: ['Month', 'Booked', 'Finished'], rows: rm.map((m) => [monthLong(m.month), m.opened, m.closed]) }}
            >
              <LineChart
                labels={rm.map((m, i) => monthLabel(m.month, i === 0))}
                long={rm.map((m) => monthLong(m.month))}
                series={[
                  { key: 'opened', name: 'Booked', color: SERIES[0], values: rm.map((m) => m.opened) },
                  { key: 'closed', name: 'Finished', color: SERIES[1], values: rm.map((m) => m.closed) },
                ]}
              />
            </ChartCard>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Tile label="Repair jobs open" value={d.repairs.open} to="/repairs?status=open" />
              <Tile label="At vendors" value={d.repairs.vendor_pending} to="/vendor-repairs" />
            </div>
          </div>
        </Section>
      )}

      {(d.emergencies || d.standby) && (
        <Section title="Out with hospitals (free)">
          <div className={grid}>
            {d.standby && <Tile label="Standby cases open" value={d.standby.open_cases} to="/standby" hint={`${d.standby.units_out} standby units out`} />}
            {d.emergencies && <Tile label="Emergency units out" value={d.emergencies.units_out} to="/emergencies" hint={`${d.emergencies.active} emergencies active`} />}
          </div>
        </Section>
      )}

      {d.low_stock?.length > 0 && (
        <Section title="Accessories at or below reorder level" subtitle="Bar = stock on hand against the reorder level.">
          <div className="card p-4">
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
              track="#f8d4d4"
              statusIcon={<AlertTriangle size={14} style={{ color: STATUS.critical }} aria-hidden />}
              statusLabel="Low"
            />
          </div>
        </Section>
      )}
    </div>
  )
}

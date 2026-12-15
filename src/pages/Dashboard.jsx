import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'

import { useGetDashboardQuery } from '../../features/reports/reportsApi'
import { useGetMyJobsQuery } from '../../features/dispatch/dispatchApi'
import usePermission from '../hooks/usePermission'
import { money } from '../lib/download'

// Ek number wala tile. to ho to click karke list par.
function Tile({ label, value, to, tone = 'slate', hint }) {
  const tones = {
    slate: 'text-slate-900',
    red: 'text-red-600',
    amber: 'text-amber-600',
    green: 'text-emerald-600',
    blue: 'text-sky-700',
  }
  const body = (
    <>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tones[value > 0 ? tone : 'slate']}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </>
  )
  return to ? (
    <Link to={to} className="card block p-4 transition hover:border-slate-300 hover:shadow-sm">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-slate-600">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>
    </section>
  )
}

export default function DashboardPage() {
  const user = useSelector((state) => state.auth.user)
  const { data, isLoading, isError, refetch } = useGetDashboardQuery(undefined, { refetchOnMountOrArgChange: 60 })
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Welcome, {user.name}</h1>
        <p className="text-sm text-slate-500">What needs attention today.</p>
      </div>

      {isLoading && <p className="text-slate-500">Loading...</p>}
      {isError && (
        <div className="card p-6">
          <p className="text-red-600">Could not load the dashboard.</p>
          <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
        </div>
      )}

      {d && (
        <>
          <Section title="My work">
            <Tile label="My open jobs" value={d.my_jobs} to="/my-jobs" tone="blue" hint="Deliveries / pickups assigned to me" />
            {staffView && (
              <>
                <Tile label="Deliveries to do" value={myDeliveries} to="/my-jobs" tone="blue" />
                <Tile label="Pickups to do" value={myPickups} to="/my-jobs" tone="amber" />
                <Tile label="Done today" value={doneToday} to="/my-jobs" tone="green" />
              </>
            )}
            {can('units.scan') && (
              <Link to="/scan" className="card block p-4 transition hover:border-slate-300 hover:shadow-sm">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Scan</div>
                <div className="mt-1 text-base font-semibold text-sky-700">Scan a machine</div>
                <div className="mt-0.5 text-xs text-slate-500">Check, receive or look up a unit by its label</div>
              </Link>
            )}
            {d.dispatches && (
              <>
                <Tile label="Out for delivery" value={d.dispatches.out_for_delivery} to="/dispatches" tone="blue" />
                <Tile label="Pickups pending" value={d.dispatches.pickups_pending} to="/dispatches" tone="amber" />
                <Tile label="To receive / check" value={d.dispatches.to_receive} to="/scan" tone="amber" hint="On the way back or waiting for the return check" />
              </>
            )}
          </Section>

          {d.units && (
            <Section title="Stock">
              <Tile label="Own units in stock" value={d.units.own_in_stock} to="/stock" tone="green" hint={`${d.units.own_total} own units in total`} />
              <Tile label="Repair stock" value={d.units.repair_stock} to="/stock?tab=repair" tone="blue" hint="Customer machines with us" />
              {d.low_stock && <Tile label="Accessories low" value={d.low_stock.length} to="/stock?tab=accessories" tone="red" />}
            </Section>
          )}

          {d.units && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-slate-600">Own units by status</h2>
              <div className="card flex flex-wrap gap-2 p-4">
                {d.units.by_status.map((s) => (
                  <Link key={s.value} to={`/stock?status=${s.value}`} className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">
                    <span className="text-slate-600">{s.label}</span> <span className="ml-1 font-semibold tabular-nums">{s.count}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(d.demos || d.emergencies || d.standby) && (
            <Section title="Out with hospitals">
              {d.demos && (
                <>
                  <Tile label="Demos active" value={d.demos.active} to="/demos" tone="blue" />
                  <Tile label="Demos ending soon" value={d.demos.ending_soon} to="/demos?state=ending_soon" tone="amber" />
                  <Tile label="Demos overdue" value={d.demos.overdue} to="/demos?state=overdue" tone="red" />
                </>
              )}
              {d.emergencies && (
                <>
                  <Tile label="Emergency units out" value={d.emergencies.units_out} to="/emergencies" tone="blue" />
                  <Tile label="Emergencies overdue" value={d.emergencies.overdue} to="/emergencies?state=overdue" tone="red" />
                </>
              )}
              {d.standby && (
                <>
                  <Tile label="Standby cases open" value={d.standby.open_cases} to="/standby" tone="blue" hint={`${d.standby.units_out} standby units out`} />
                  <Tile label="Standby overdue" value={d.standby.overdue} to="/standby" tone="red" />
                </>
              )}
            </Section>
          )}

          {d.repairs && (
            <Section title="Repairs">
              <Tile label="Repairs open" value={d.repairs.open} to="/repairs" tone="blue" />
              <Tile label="Need standby (no case yet)" value={d.repairs.standby_needed} to="/standby/new" tone="amber" />
              <Tile label="At vendors" value={d.repairs.vendor_pending} to="/vendor-repairs" tone="blue" />
              <Tile label="Vendor overdue" value={d.repairs.vendor_overdue} to="/vendor-repairs?state=overdue" tone="red" />
            </Section>
          )}

          {d.sales && (
            <Section title="Sales">
              <Tile label="Invoices this month" value={d.sales.this_month_count} to="/sales" tone="green" />
              {d.sales.this_month_total !== undefined && (
                <div className="card p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Sales this month</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">{money(d.sales.this_month_total)}</div>
                  <div className="mt-0.5 text-xs text-slate-500">Including GST</div>
                </div>
              )}
              <Tile label="Sales to dispatch" value={d.sales.to_dispatch} to="/sales?status=open" tone="amber" />
            </Section>
          )}

          {d.low_stock?.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-slate-600">Accessories at or below reorder level</h2>
              <div className="card divide-y text-sm">
                {d.low_stock.map((s) => (
                  <div key={s.product_id} className="flex justify-between px-4 py-2">
                    <span>{s.product}</span>
                    <span className="tabular-nums text-red-600">{s.qty_on_hand} <span className="text-slate-400">/ {s.reorder_level}</span></span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

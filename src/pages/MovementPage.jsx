import { Link, useParams, useSearchParams } from 'react-router-dom'
import { FileText } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'

import { useGetMovementQuery } from '../../features/dispatch/dispatchApi'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import { formatDate, openFile } from '../lib/download'

// These movements have no delivery challan (the backend refuses too)
const NO_CHALLAN = ['purchase', 'repair_in', 'return']

function Info({ label, children }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-medium">{children ?? '-'}</div>
    </div>
  )
}

// The common page for every movement (sale, demo, standby, emergency, repair, return).
// It holds the lines and dispatches; later modules (invoice, demo convert) hook in here.
export default function MovementPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { can } = usePermission()
  const { data, isLoading, isError, refetch } = useGetMovementQuery(id)
  const m = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !m) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this movement.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  const overdue = m.is_overdue
  const showChallan = !NO_CHALLAN.includes(m.type.value) && m.status !== 'cancelled'
  const openChallan = async () => {
    try {
      await openFile(`/movements/${m.id}/challan`)
    } catch {
      toast.error('Could not open the delivery challan.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Link to="/dispatches" className="text-sm text-slate-500 hover:underline">← Dispatches</Link>
        <h1 className="page-title flex flex-wrap items-center gap-3">
          {m.type.label} #{m.id}
          <span className={`badge ${m.status === 'open' ? 'badge-blue' : 'badge-gray'}`}>
            {m.status}{m.close_reason ? ` · ${m.close_reason}` : ''}
          </span>
          {m.is_urgent && <span className="badge bg-red-50 text-red-700">Urgent</span>}
          {overdue && <span className="badge bg-red-50 text-red-700">Overdue</span>}
        </h1>
        {m.type.value === 'repair_in' && (
          <Link to={`/repairs/${m.id}`} className="link-action text-sm">Open repair details →</Link>
        )}
        {m.type.value === 'demo' && can('demos.view') && (
          <Link to={`/demos/${m.id}`} className="link-action text-sm">Open demo details →</Link>
        )}
        {m.type.value === 'sale' && can('sales.view') && (
          <Link to={`/sales/${m.id}`} className="link-action text-sm">Open sale and invoice →</Link>
        )}
      </div>
      {showChallan && (
        <button onClick={openChallan} className="btn btn-secondary">
          <FileText size={16} /> Delivery challan
        </button>
      )}
      </div>

      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <Info label={m.vendor ? 'Vendor' : 'Hospital'}>{m.vendor ?? (m.hospital ? `${m.hospital.name}${m.hospital.city ? `, ${m.hospital.city}` : ''}` : '-')}</Info>
        <Info label="Doctor">{m.doctor?.name}</Info>
        <Info label="Started">{formatDate(m.start_date)}</Info>
        <Info label={m.end_date ? 'Ended' : 'Expected back'}>{formatDate(m.end_date ?? m.expected_return_date)}</Info>
        {m.parent && (
          <Info label="Transferred from">
            <Link to={`/movements/${m.parent.id}`} className="link-action">#{m.parent.id} {m.parent.hospital}</Link>
          </Info>
        )}
        {m.children.filter((c) => c.type === m.type.value).length > 0 && (
          <Info label="Transferred to">
            {m.children.filter((c) => c.type === m.type.value).map((c) => (
              <Link key={c.id} to={`/movements/${c.id}`} className="link-action mr-2">#{c.id} {c.hospital}</Link>
            ))}
          </Info>
        )}
        <Info label="Created by">{m.created_by}</Info>
        {m.notes && <div className="sm:col-span-4"><Info label="Notes"><span className="whitespace-pre-line font-normal">{m.notes}</span></Info></div>}
      </div>

      <div className="card">
        <h2 className="border-b px-5 py-3 font-semibold">Items</h2>
        <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th className="px-5 py-2">Unit</th>
              <th className="px-5 py-2">Product</th>
              <th className="px-5 py-2">Status</th>
              <th className="px-5 py-2">Line</th>
            </tr>
          </thead>
          <tbody>
            {m.items.map((i) => (
              <tr key={i.id} className="border-t">
                <td className="px-5 py-2">
                  {i.unit ? <Link to={`/units/${i.unit.id}`} className="link-action font-mono">{i.unit.serial_no}</Link> : `Qty ${i.qty}`}
                </td>
                <td className="px-5 py-2">
                  {i.product}
                  {i.problem && <div className="text-xs text-slate-500">Problem: {i.problem}</div>}
                </td>
                <td className="px-5 py-2">{i.unit && <UnitStatusBadge status={i.unit.status} />}</td>
                <td className="px-5 py-2 text-slate-600">{i.returned_at ? `Closed ${formatDate(i.returned_at)}` : 'Open'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      <MovementDispatches key={m.id} movementId={m.id} autoDeliver={params.get('deliver') === '1'} />
    </div>
  )
}

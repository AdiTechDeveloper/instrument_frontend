import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FileDown, LifeBuoy, Printer, Receipt, Wrench } from 'lucide-react'
import toast from 'react-hot-toast'

import { useGetRepairQuery } from '../../features/inventory/inventoryApi'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import { formatDate, formatDateTime, openFile } from '../lib/download'
import usePermission from '../hooks/usePermission'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import RepairInvoiceModal from '../componenets/inventory/RepairInvoiceModal'
import { money } from '../lib/download'
import { VENDOR_OUTCOME } from '../lib/service'

export default function RepairDetailPage() {
  const { id } = useParams()
  const { data, isLoading, isError, refetch } = useGetRepairQuery(id)
  const [printing, setPrinting] = useState(false)
  const [invoicing, setInvoicing] = useState(false)
  const { can } = usePermission()
  const r = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !r) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this repair.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  const printLabel = async () => {
    setPrinting(true)
    try {
      await openFile(`/units/${r.unit.id}/label`)
    } catch {
      // toast interceptor se
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/repairs" className="text-sm text-slate-500 hover:underline">← Repairs</Link>
          <h1 className="page-title flex items-center gap-3">
            Repair #{r.id}
            <span className={`badge ${r.status === 'open' ? 'badge-blue' : 'badge-gray'}`}>{r.status}</span>
            {r.standby_needed && <span className="badge bg-amber-50 text-amber-700">Standby needed</span>}
          </h1>
          <p className="text-sm text-slate-500">
            Received {formatDate(r.start_date)} by {r.created_by ?? '-'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.can?.standby && r.standby_needed && (
            <Link to={`/standby/new?repair=${r.id}`} className="btn btn-primary"><LifeBuoy size={16} /> Open standby case</Link>
          )}
          {r.can?.vendor && (
            <Link to={`/vendor-repairs/new?unit=${r.unit.id}`} className="btn btn-secondary"><Wrench size={16} /> Send to vendor</Link>
          )}
          {r.can?.invoice && (
            <button onClick={() => setInvoicing(true)} className="btn btn-secondary"><Receipt size={16} /> Repair invoice</button>
          )}
          {r.unit && (
            <button onClick={printLabel} disabled={printing} className="btn btn-secondary">
              <Printer size={16} /> {printing ? 'Preparing...' : 'Print label'}
            </button>
          )}
        </div>
      </div>

      {r.registered_here && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This machine was registered at this repair-in (bought outside). Stick the printed label on it.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-3 p-5 text-sm">
          <h2 className="font-semibold">Customer</h2>
          <div>{r.hospital?.name}{r.hospital?.city ? `, ${r.hospital.city}` : ''}</div>
          {r.doctor && <div className="text-slate-600">Dr. {r.doctor.name}</div>}
        </div>

        {r.unit && (
          <div className="card space-y-3 p-5 text-sm">
            <h2 className="font-semibold">Machine</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/units/${r.unit.id}`} className="link-action font-mono">{r.unit.serial_no}</Link>
              <UnitStatusBadge status={r.unit.status} />
            </div>
            <div>
              {r.unit.product} · {r.unit.model_number} · {r.unit.manufacturer}
            </div>
            <div className="text-slate-600">Mfr serial: <span className="font-mono">{r.unit.mfr_serial_no}</span></div>
            <div className="text-slate-600">{r.unit.bought_from_us ? 'Sold by us' : 'Bought outside'}</div>
            <WarrantyInfo warranty={r.warranty} />
          </div>
        )}
      </div>

      <div className="card space-y-4 p-5 text-sm">
        <div>
          <h2 className="mb-1 font-semibold">Complaint</h2>
          <p className="whitespace-pre-line">{r.problem}</p>
        </div>
        {r.condition_notes && (
          <div>
            <h2 className="mb-1 font-semibold">Condition at receipt</h2>
            <p className="whitespace-pre-line">{r.condition_notes}</p>
          </div>
        )}
        {r.notes && (
          <div>
            <h2 className="mb-1 font-semibold">Notes</h2>
            <p className="whitespace-pre-line">{r.notes}</p>
          </div>
        )}
        <p className="text-xs text-slate-400">Created {formatDateTime(r.created_at)}</p>
      </div>

      {(r.standby_case || r.vendor_repairs?.length > 0 || r.invoices?.length > 0) && (
        <div className="card space-y-3 p-5 text-sm">
          {r.standby_case && (
            <div>
              Standby case: <Link to={`/standby/${r.standby_case.id}`} className="link-action">#{r.standby_case.id} ({r.standby_case.status})</Link>
            </div>
          )}
          {r.vendor_repairs?.length > 0 && (
            <div>
              <h2 className="mb-1 font-semibold">At repair vendor</h2>
              <ul className="space-y-1">
                {r.vendor_repairs.map((v) => (
                  <li key={v.id}>
                    <Link to={`/vendor-repairs/${v.id}`} className="link-action">#{v.id} {v.vendor}</Link>
                    <span className="ml-2 text-slate-500">{v.status}</span>
                    {v.outcome && <span className={`badge ml-2 ${VENDOR_OUTCOME[v.outcome]?.className ?? 'badge-gray'}`}>{VENDOR_OUTCOME[v.outcome]?.label ?? v.outcome}</span>}
                    {v.return_notes && <span className="ml-2 text-slate-600">{v.return_notes}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {r.invoices?.length > 0 && (
            <div>
              <h2 className="mb-1 font-semibold">Repair invoices</h2>
              <ul className="space-y-1">
                {r.invoices.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-mono">{inv.number}</span>
                    <span className="text-slate-500">{inv.date}</span>
                    <span>{money(inv.total)}</span>
                    {inv.status === 'cancelled' && <span className="badge badge-gray">cancelled</span>}
                    <button
                      onClick={() => openFile(`/invoices/${inv.id}/pdf`).catch(() => toast.error('Could not open the invoice.'))}
                      className="btn btn-secondary btn-sm"
                    >
                      <FileDown size={14} /> PDF
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Repair ke baad customer ko wapas bhejna (delivery + OTP) */}
      {can('dispatches.view') && <MovementDispatches movementId={r.id} />}

      {invoicing && <RepairInvoiceModal repair={r} onClose={() => setInvoicing(false)} />}

      {r.photos?.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Photos</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {r.photos.map((p) => (
              <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border">
                <img src={p.url} alt={p.caption ?? 'Repair photo'} className="aspect-square w-full object-cover" loading="lazy" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

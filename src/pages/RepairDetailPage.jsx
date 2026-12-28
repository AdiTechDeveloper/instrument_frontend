import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { FileDown, HelpCircle, LifeBuoy, Printer, Receipt, Repeat, Truck, Wrench, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { useCancelRepairMutation, useGetRepairQuery } from '../../features/inventory/inventoryApi'
import ReasonModal from '../componenets/ui/ReasonModal'
import { accessoryText } from '../lib/accessories'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import { formatDate, formatDateTime, openFile } from '../lib/download'
import usePermission from '../hooks/usePermission'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import RepairInvoiceModal from '../componenets/inventory/RepairInvoiceModal'
import IdentifyMachineModal from '../componenets/inventory/IdentifyMachineModal'
import { money } from '../lib/download'
import { VENDOR_OUTCOME } from '../lib/service'

export default function RepairDetailPage() {
  const { id } = useParams()
  const { data, isLoading, isError, refetch } = useGetRepairQuery(id)
  const [printing, setPrinting] = useState(false)
  const [invoicing, setInvoicing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [identifying, setIdentifying] = useState(null) // the machine being identified (booked as not known yet)
  const [cancelRepair] = useCancelRepairMutation()
  const [params] = useSearchParams()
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

  const machines = r.machines ?? []
  const printLabel = async (unitId) => {
    setPrinting(true)
    try {
      await openFile(`/units/${unitId}/label`)
    } catch {
      // toast from the interceptor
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
          {r.can?.standby && (
            <Link to={`/standby/new?repair=${r.id}`} className={`btn ${r.standby_needed ? 'btn-primary' : 'btn-secondary'}`}>
              <LifeBuoy size={16} /> Open standby case
            </Link>
          )}
          {r.can?.invoice && (
            <button onClick={() => setInvoicing(true)} className="btn btn-secondary"><Receipt size={16} /> Repair invoice</button>
          )}
          {/* The customer wants a new machine instead (repaired or not): their machine becomes ours */}
          {r.can?.buyback && (
            <Link
              to={`/buybacks/new?hospital=${r.hospital?.id}&items=${machines.filter((m) => m.can_buyback).map((m) => m.item_id).join(',')}`}
              className="btn btn-secondary"
              title="The customer takes new machine(s) from our stock and gives their machine(s) to us"
            >
              <Repeat size={16} /> Buyback (new machine)
            </Link>
          )}
          {r.can?.cancel && (
            <button onClick={() => setCancelling(true)} className="btn btn-secondary"><X size={16} /> Cancel repair</button>
          )}
        </div>
      </div>

      {r.awaiting_pickup && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <Truck size={16} />
          Waiting for our pickup: the machines are still at the hospital. Schedule the pickup below (no OTP): staff scan the
          machines that have our label and tick “Mark collected” for the rest; the office then receives / identifies them.
        </div>
      )}
      {r.to_identify > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <HelpCircle size={16} />
          {r.to_identify === 1 ? 'A machine has reached us and is not identified yet.' : `${r.to_identify} machines have reached us and are not identified yet.`}{' '}
          Use “Identify machine” on it: find it by its serial, or register it with our serial.
        </div>
      )}
      {r.registered_here && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          A machine was registered at this repair-in (bought outside). Print its label and stick it on the machine.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-3 p-5 text-sm">
          <h2 className="font-semibold">Customer</h2>
          <div>{r.hospital?.name}{r.hospital?.city ? `, ${r.hospital.city}` : ''}</div>
          {r.doctor && <div className="text-slate-600">Dr. {r.doctor.name}</div>}
        </div>

        <div className="card space-y-3 p-5 text-sm">
          <h2 className="font-semibold">Job</h2>
          <div>{machines.length} machine{machines.length === 1 ? '' : 's'}</div>
          {r.notes && <p className="whitespace-pre-line text-slate-600">{r.notes}</p>}
          <p className="text-xs text-slate-400">Created {formatDateTime(r.created_at)}</p>
        </div>
      </div>

      {machines.map((mc) => mc.to_identify ? (
        <div key={mc.item_id} className="card space-y-3 border-amber-200 p-5 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-amber-50 text-amber-700">Not identified yet</span>
                {!mc.done && (
                  <span className={`badge ${mc.collected ? 'badge-blue' : 'badge-gray'}`}>{mc.collected ? 'Collected' : 'Waiting for pickup'}</span>
                )}
                {mc.done && <span className="badge badge-gray">{mc.outcome ?? 'Done'}</span>}
              </div>
              <div>{[mc.product, mc.model_number].filter(Boolean).join(' · ') || 'Product not known'}</div>
              {mc.description && <div className="text-slate-600">{mc.description}</div>}
            </div>
            {!mc.done && mc.collected && r.can?.identify && (
              <button onClick={() => setIdentifying(mc)} className="btn btn-primary btn-sm"><HelpCircle size={14} /> Identify machine</button>
            )}
          </div>
          {!mc.done && !mc.collected && (
            <p className="text-xs text-slate-500">It has no label yet: on the pickup, staff tick “Mark collected”. Identify it when it reaches the office.</p>
          )}
          <div>
            <span className="font-medium">Complaint: </span>
            <span className="whitespace-pre-line">{mc.problem}</span>
          </div>
          {mc.condition_notes && (
            <div>
              <span className="font-medium">Condition at receipt: </span>
              <span className="whitespace-pre-line">{mc.condition_notes}</span>
            </div>
          )}
          {mc.accessories?.length > 0 && (
            <div>
              <span className="font-medium">Came with: </span>
              {accessoryText(mc.accessories)}
            </div>
          )}
        </div>
      ) : (
        <div key={mc.item_id} className="card space-y-3 p-5 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/units/${mc.id}`} className="link-action font-mono">{mc.serial_no}</Link>
                <UnitStatusBadge status={mc.status} />
                {mc.done && (
                  <span className="badge badge-gray">
                    {{ delivered: 'Back with the customer', taken_over: 'Taken over (standby kept)', bought_back: 'Bought back (new machine given)' }[mc.outcome] ?? mc.outcome ?? 'Done'}
                  </span>
                )}
                {mc.buyback_sale_id && can('sales.view') && (
                  <Link to={`/sales/${mc.buyback_sale_id}`} className="link-action text-xs">Sale #{mc.buyback_sale_id}</Link>
                )}
              </div>
              <div>{mc.product} · {mc.model_number} · {mc.manufacturer}</div>
              <div className="text-slate-600">
                Mfr serial: <span className="font-mono">{mc.mfr_serial_no}</span> · {mc.bought_from_us ? 'Sold by us' : 'Bought outside'}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!mc.done && mc.status.value === 'under_repair' && can('repairs.create') && (
                <Link to={`/vendor-repairs/new?unit=${mc.id}`} className="btn btn-secondary btn-sm"><Wrench size={14} /> Send to vendor</Link>
              )}
              {mc.can_buyback && machines.filter((m) => m.can_buyback).length > 1 && (
                <Link to={`/buybacks/new?hospital=${r.hospital?.id}&items=${mc.item_id}`} className="btn btn-secondary btn-sm"><Repeat size={14} /> Buyback</Link>
              )}
              <button onClick={() => printLabel(mc.id)} disabled={printing} className="btn btn-secondary btn-sm">
                <Printer size={14} /> {printing ? 'Preparing...' : 'Print label'}
              </button>
            </div>
          </div>
          <WarrantyInfo warranty={mc.warranty} />
          <div>
            <span className="font-medium">Complaint: </span>
            <span className="whitespace-pre-line">{mc.problem}</span>
          </div>
          {mc.condition_notes && (
            <div>
              <span className="font-medium">Condition at receipt: </span>
              <span className="whitespace-pre-line">{mc.condition_notes}</span>
            </div>
          )}
          {mc.accessories?.length > 0 && (
            <div>
              <span className="font-medium">Came with: </span>
              {accessoryText(mc.accessories)}
            </div>
          )}
        </div>
      ))}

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
                    {machines.length > 1 && <span className="ml-2 font-mono text-xs text-slate-500">{machines.find((mc) => mc.id === v.unit_id)?.serial_no}</span>}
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

      {/* Sending it back to the customer after the repair (delivery + OTP) */}
      {can('dispatches.view') && <MovementDispatches movementId={r.id} autoPickup={params.get('pickup') === '1'} />}

      {cancelling && (
        <ReasonModal
          title="Cancel this repair"
          intro={
            r.standby_case?.status === 'open'
              ? 'Only before anything is collected. The machines simply stay with the customer. Standby units still at the office go back to stock now (a delivery not made yet is called off); units already at the hospital must be picked up, then close the standby case.'
              : 'Only before anything is collected. The machines simply stay with the customer.'
          }
          confirmText="Cancel repair"
          danger
          onSubmit={async (reason) => {
            const res = await cancelRepair({ id: r.id, reason }).unwrap()
            toast.success(res.message || 'Repair cancelled.', { duration: 7000 })
          }}
          onClose={() => setCancelling(false)}
        />
      )}

      {invoicing && <RepairInvoiceModal repair={r} onClose={() => setInvoicing(false)} />}
      {identifying && <IdentifyMachineModal repairId={r.id} machine={identifying} onClose={() => setIdentifying(null)} />}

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

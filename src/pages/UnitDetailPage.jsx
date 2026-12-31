import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PackageCheck, Pencil, Printer, RefreshCw, Trash2, Undo, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useGetUnitQuery, useScrapUnitMutation, useUnitToStockMutation, useUpdateMfrSerialMutation } from '../../features/inventory/inventoryApi'
import ReasonModal from '../componenets/ui/ReasonModal'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import { holderText } from '../lib/holder'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import { formatDate, formatDateTime, money, openFile } from '../lib/download'
import { useReverseUnitMutation } from '../../features/dispatch/dispatchApi'
import DispatchFormModal from '../componenets/dispatch/DispatchFormModal'
import Modal from '../componenets/ui/Modal'
import RenewWarrantyModal from '../componenets/sales/RenewWarrantyModal'

/** Correct the manufacturer serial (e.g. a placeholder from a quick stock entry). Our serial and QR label stay. */
function MfrSerialModal({ unit, onClose }) {
  const [value, setValue] = useState(unit.mfr_serial_no ?? '')
  const [error, setError] = useState('')
  const [save, { isLoading }] = useUpdateMfrSerialMutation()

  const submit = async (e) => {
    e.preventDefault()
    const v = value.trim()
    if (!v) return setError('Enter the manufacturer serial number.')
    if (!/^[A-Za-z0-9][A-Za-z0-9\-/._]*$/.test(v)) return setError('Use only letters, numbers and - / . _ (no spaces).')
    try {
      await save({ id: unit.id, mfr_serial_no: v }).unwrap()
      toast.success('Manufacturer serial saved.')
      onClose()
    } catch (err) {
      setError(err?.data?.errors?.mfr_serial_no?.[0] ?? 'Could not save.')
    }
  }

  return (
    <Modal title="Edit manufacturer serial" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          The serial on the machine&apos;s own plate. Our serial <span className="font-mono">{unit.serial_no}</span> and its QR label
          do not change, so the printed label keeps working.
        </p>
        <div>
          <label htmlFor="mfr-serial" className="label mb-1.5 block">Manufacturer serial</label>
          <input
            id="mfr-serial"
            value={value}
            maxLength={100}
            autoFocus
            onChange={(e) => (setValue(e.target.value.replace(/\s/g, '')), setError(''))}
            className={`input font-mono ${error ? 'input-error' : ''}`}
          />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

function Info({ label, children }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-medium">{children ?? '-'}</div>
    </div>
  )
}

export default function UnitDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const [printing, setPrinting] = useState(false)
  const [pickupOpen, setPickupOpen] = useState(false)
  const [reverseOpen, setReverseOpen] = useState(false)
  const [renewing, setRenewing] = useState(false)
  const [editingSerial, setEditingSerial] = useState(false)
  // Our machine under repair at the office: 'stock' (it works) or 'scrap' (written off)
  const [disposing, setDisposing] = useState(null)
  const [toStock] = useUnitToStockMutation()
  const [scrapUnit] = useScrapUnitMutation()
  const [reason, setReason] = useState('')
  const [reverseUnit, reverseState] = useReverseUnitMutation()
  const { data, isLoading, isError, refetch } = useGetUnitQuery(id)
  const u = data?.data

  const printLabel = async () => {
    setPrinting(true)
    try {
      await openFile(`/units/${u.id}/label`)
    } catch {
      // toast from the interceptor
    } finally {
      setPrinting(false)
    }
  }

  const doReverse = async (e) => {
    e.preventDefault()
    if (reason.trim().length < 5) return toast.error('Write the reason (at least 5 characters).')
    try {
      await reverseUnit({ unitId: u.id, reason: reason.trim() }).unwrap()
      toast.success('Last status change reversed.')
      setReverseOpen(false)
      setReason('')
    } catch (err) {
      const errors = err?.data?.errors
      if (errors) toast.error(Object.values(errors)[0][0])
    }
  }

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !u) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this unit.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  // Pick up a machine the customer has, for repair
  const canPickup = can('dispatches.create') && ['sold', 'repaired_delivered'].includes(u.status.value) && u.holder?.type === 'hospital'
  const lastIsReversible = u.events[0] && u.events[0].from && !u.events[0].is_reversal

  return (
    <div className="space-y-4">
      {pickupOpen && (
        <DispatchFormModal unitId={u.id} direction="pickup" title={`Pickup ${u.serial_no} for repair`} onClose={() => setPickupOpen(false)} />
      )}
      {disposing === 'stock' && (
        <ReasonModal
          title={`Move ${u.serial_no} to stock`}
          intro="It works (checked or repaired at the office), so it goes to our stock and can be sold, lent on demo or used as standby. Its repair job at the office ends."
          label="Note"
          minLength={0}
          confirmText="Move to stock"
          onSubmit={async (note) => {
            await toStock({ id: u.id, note: note || null }).unwrap()
            toast.success(`${u.serial_no} is in stock.`)
          }}
          onClose={() => setDisposing(null)}
        />
      )}
      {disposing === 'scrap' && (
        <ReasonModal
          title={`Scrap ${u.serial_no}`}
          intro="Not worth repairing: it is written off for good and can no longer be sold or lent. This cannot be undone here."
          confirmText="Scrap it"
          danger
          onSubmit={async (reason) => {
            await scrapUnit({ id: u.id, reason }).unwrap()
            toast.success(`${u.serial_no} is scrapped.`)
          }}
          onClose={() => setDisposing(null)}
        />
      )}
      {reverseOpen && (
        <Modal title="Undo last status change" onClose={() => setReverseOpen(false)} locked={reverseState.isLoading} size="sm">
          <form onSubmit={doReverse} className="space-y-4">
            <p className="text-sm text-slate-600">
              {u.events[0].to.label} → back to <span className="font-medium">{u.events[0].from.label}</span>. This is logged.
            </p>
            <textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why? (e.g. scanned the wrong unit)" className="input" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReverseOpen(false)} className="btn btn-secondary">Back</button>
              <button type="submit" disabled={reverseState.isLoading} className="btn btn-danger">{reverseState.isLoading ? 'Reversing...' : 'Reverse'}</button>
            </div>
          </form>
        </Modal>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/stock" className="text-sm text-slate-500 hover:underline">← Stock</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            <span className="font-mono">{u.serial_no}</span>
            <UnitStatusBadge status={u.status} />
            {u.used && <span className="badge bg-amber-50 text-amber-800">Used</span>}
          </h1>
          <p className="text-sm text-slate-500">
            {u.product.name} · {u.product.model_number} · {u.product.manufacturer?.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canPickup && (
            <button onClick={() => setPickupOpen(true)} className="btn btn-secondary">
              <Undo2 size={16} /> Schedule pickup
            </button>
          )}
          {u.can?.to_stock && (
            <button onClick={() => setDisposing('stock')} className="btn btn-secondary">
              <PackageCheck size={16} /> Move to stock
            </button>
          )}
          {u.can?.scrap && (
            <button onClick={() => setDisposing('scrap')} className="btn btn-secondary text-red-600">
              <Trash2 size={16} /> Scrap
            </button>
          )}
          {can('units.status_reverse') && lastIsReversible && (
            <button onClick={() => setReverseOpen(true)} className="btn btn-secondary text-red-600">
              <Undo size={16} /> Undo last change
            </button>
          )}
          <button onClick={printLabel} disabled={printing} className="btn btn-secondary">
            <Printer size={16} /> {printing ? 'Preparing...' : 'Print label'}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-4 p-5 lg:col-span-2">
          <h2 className="font-semibold">Unit</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Info label="Manufacturer serial">
              <span className="font-mono">{u.mfr_serial_no ?? '-'}</span>
              {u.can?.edit_mfr_serial && (
                <button onClick={() => setEditingSerial(true)} className="link-action ml-2 inline-flex items-center gap-1 text-xs font-normal">
                  <Pencil size={12} /> Edit
                </button>
              )}
            </Info>
            <Info label="Ownership">
              <span className={`badge ${u.ownership === 'own' ? 'badge-blue' : 'badge-purple'}`}>
                {u.ownership === 'own' ? 'Our stock' : 'Customer'}
              </span>
            </Info>
            <Info label="Currently with">{holderText(u.holder)}</Info>
            {u.owner_hospital && <Info label="Owner">{u.owner_hospital.name}</Info>}
            {u.used && (
              <Info label="Used machine">
                Ours since {formatDate(u.used.since)}{u.used.from ? `, from ${u.used.from.name}` : ''} (buyback / exchange)
              </Info>
            )}
            <Info label="Category">
              {u.product.category}
              {u.product.subcategory ? ` / ${u.product.subcategory}` : ''}
            </Info>
            <Info label="HSN">{u.product.hsn_code}</Info>
            <Info label="Registered">{formatDate(u.created_at)}</Info>
          </div>
          {u.notes && <Info label="Notes"><span className="whitespace-pre-line font-normal">{u.notes}</span></Info>}
        </div>

        <div className="space-y-4">
          <div className="card space-y-2 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Warranty</h2>
              {u.warranty?.can_renew && (
                <button onClick={() => setRenewing(true)} className="btn btn-secondary btn-sm"><RefreshCw size={13} /> Renew</button>
              )}
            </div>
            <WarrantyInfo warranty={u.warranty} />
          </div>
          <div className="card space-y-2 p-5">
            <h2 className="font-semibold">Purchase</h2>
            {u.purchase ? (
              <div className="space-y-1 text-sm">
                <Link to={`/purchases/${u.purchase.id}`} className="link-action">
                  {u.purchase.manufacturer?.name ?? u.purchase.supplier_name} · {u.purchase.invoice_no}
                </Link>
                <div className="text-slate-500">{formatDate(u.purchase.invoice_date)}</div>
                {can('prices.view') && <div>Cost: {money(u.purchase.unit_cost)}</div>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Not bought by us (customer machine).</p>
            )}
          </div>
        </div>
      </div>

      {u.movements.length > 0 && (
        <div className="card">
          <h2 className="border-b px-5 py-3 font-semibold">Movements</h2>
          <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="px-5 py-2">Date</th>
                <th className="px-5 py-2">Type</th>
                <th className="px-5 py-2">With</th>
                <th className="px-5 py-2">Problem</th>
                <th className="px-5 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {u.movements.map((m) => (
                <tr key={m.id} className="border-t">
                  <td className="whitespace-nowrap px-5 py-2">{formatDate(m.start_date)}</td>
                  <td className="px-5 py-2">
                    {m.type.value === 'purchase' ? m.type.label : <Link to={`/movements/${m.id}`} className="link-action">{m.type.label} #{m.id}</Link>}
                  </td>
                  <td className="px-5 py-2">{m.hospital ?? m.vendor ?? '-'}</td>
                  <td className="px-5 py-2 text-slate-600">{m.problem ?? '-'}</td>
                  <td className="px-5 py-2">
                    <span className={`badge ${m.status === 'open' ? 'badge-blue' : 'badge-gray'}`}>{m.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      <div className="card p-5">
        <h2 className="mb-4 font-semibold">Timeline</h2>
        <ol className="relative space-y-5 border-l border-slate-200 pl-6">
          {u.events.map((e) => (
            <li key={e.id} className="relative">
              <span
                className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                  e.is_reversal ? 'bg-red-500' : 'bg-brand-500'
                }`}
              />
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {e.from ? (
                  <>
                    <UnitStatusBadge status={e.from} /> <span className="text-slate-400">→</span>
                  </>
                ) : (
                  <span className="badge badge-gray">Registered</span>
                )}
                <UnitStatusBadge status={e.to} />
                {e.is_reversal && <span className="badge bg-red-50 text-red-700">Reversal</span>}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {formatDateTime(e.created_at)}
                {e.user ? ` · ${e.user}` : ''}
                {e.movement ? ` · ${e.movement.label} #${e.movement.id}` : ''}
                {' · with '}
                {holderText(e.holder)}
              </div>
              {e.note && <div className="mt-1 text-sm text-slate-700">{e.note}</div>}
            </li>
          ))}
        </ol>
      </div>

      {editingSerial && <MfrSerialModal unit={u} onClose={() => setEditingSerial(false)} />}
      {renewing && u.warranty && (
        <RenewWarrantyModal w={u.warranty} title={`Renew · ${u.serial_no}`} onClose={() => setRenewing(false)} />
      )}
    </div>
  )
}

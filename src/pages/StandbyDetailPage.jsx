import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Repeat, Send, X } from 'lucide-react'
import toast from 'react-hot-toast'

import {
  useCloseStandbyCaseMutation,
  useGetStandbyCaseQuery,
  useGiveStandbyUnitMutation,
  useReplaceStandbyUnitMutation,
} from '../../features/service/serviceApi'
import usePermission from '../hooks/usePermission'
import MovementDispatches from '../componenets/dispatch/MovementDispatches'
import InStockUnitPicker from '../componenets/inventory/InStockUnitPicker'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import WarrantyInfo from '../componenets/inventory/WarrantyInfo'
import StockAccessoryPicker from '../componenets/inventory/StockAccessoryPicker'
import Modal from '../componenets/ui/Modal'
import ReasonModal from '../componenets/ui/ReasonModal'
import { formatDate } from '../lib/download'
import { checkStockAccessories, stockAccessoriesBody } from '../lib/accessories'

const today = () => new Date().toISOString().slice(0, 10)

// Give standby units (one or more) or replace faulty ones (which are faulty + reason + new units)
function UnitModal({ caseId, replace, outUnits = [], onClose }) {
  const [units, setUnits] = useState([])
  const [accessories, setAccessories] = useState([]) // give: { key, product_id, qty }
  const [accErrors, setAccErrors] = useState({})
  const [failedIds, setFailedIds] = useState(outUnits.length === 1 ? [outUnits[0].id] : [])
  const [expected, setExpected] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [give, giveState] = useGiveStandbyUnitMutation()
  const [swap, swapState] = useReplaceStandbyUnitMutation()
  const busy = giveState.isLoading || swapState.isLoading

  const submit = async (e) => {
    e.preventDefault()
    if (replace && failedIds.length === 0) return setError('Tick the standby unit(s) that failed.')
    if (replace && reason.trim().length < 5) return setError('Write what went wrong (at least 5 characters).')
    if (units.length === 0 && (replace || accessories.length === 0)) {
      return setError(replace ? 'Choose at least one unit to send instead.' : 'Choose at least one unit or accessory.')
    }
    const accE = replace ? {} : checkStockAccessories(accessories)
    setAccErrors(accE)
    if (Object.keys(accE).length) return setError('Check the accessories.')
    try {
      const body = { id: caseId, unit_ids: units.map((u) => u.id), expected_return_date: expected || null }
      await (replace
        ? swap({ ...body, failed_unit_ids: failedIds, reason: reason.trim() })
        : give({ ...body, accessories: stockAccessoriesBody(accessories) })
      ).unwrap()
      toast.success(replace ? 'Replacement saved. Deliver it, and pick up the failed unit(s).' : 'Standby unit(s) reserved. Now deliver them.')
      onClose()
    } catch (err) {
      if (err?.data?.errors) setAccErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not save.'))
    }
  }

  return (
    <Modal title={replace ? 'Replace failed standby unit(s)' : 'Give standby units'} onClose={onClose} locked={busy}>
      <form onSubmit={submit} className="space-y-4">
        {replace && (
          <>
            <div>
              <label className="label mb-1.5 block">Which standby unit(s) failed?</label>
              <div className="space-y-1 rounded-lg border p-3 text-sm">
                {outUnits.map((u) => (
                  <label key={u.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={failedIds.includes(u.id)}
                      onChange={(e) => setFailedIds((l) => (e.target.checked ? [...l, u.id] : l.filter((x) => x !== u.id)))}
                    />
                    <span className="font-mono">{u.serial_no}</span> <span className="text-slate-600">{u.product}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label mb-1.5 block">What went wrong?</label>
              <textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
              <p className="mt-1 text-xs text-slate-500">When a failed unit is back at the office (scan / received), it goes to repair automatically.</p>
            </div>
          </>
        )}
        <div>
          <label className="label mb-1.5 block">{replace ? 'Send instead' : 'Units to give'} ({units.length})</label>
          {units.length > 0 && (
            <ul className="mb-2 divide-y rounded-lg border">
              {units.map((u) => (
                <li key={u.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span><span className="font-mono font-medium">{u.serial_no}</span> <span className="text-slate-600">{u.product?.name}</span></span>
                  <button type="button" onClick={() => setUnits((l) => l.filter((x) => x.id !== u.id))} className="btn btn-secondary btn-sm" aria-label="Remove">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="-mx-5">
            <InStockUnitPicker selectedIds={units.map((u) => u.id)} onAdd={(u) => setUnits((l) => [...l, u])} disabled={units.length >= 20} />
          </div>
        </div>
        {!replace && (
          <StockAccessoryPicker value={accessories} onChange={(v) => (setAccessories(v), setAccErrors({}), setError(''))} errors={accErrors} />
        )}
        {replace && <p className="text-xs text-slate-500">Accessories lent with the failed unit(s) move to the replacement automatically.</p>}
        <div>
          <label className="label mb-1.5 block">Expected back (optional)</label>
          <input type="date" min={today()} value={expected} onChange={(e) => setExpected(e.target.value)} className="input max-w-xs" />
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={busy} className="btn btn-primary">{busy ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function StandbyDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const [modal, setModal] = useState(null) // 'give' | 'replace' | 'close'
  const { data, isLoading, isError, refetch } = useGetStandbyCaseQuery(id)
  const [closeCase] = useCloseStandbyCaseMutation()
  const c = data?.data

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !c) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this standby case.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }
  const a = c.customer_unit
  const openMoves = c.chain.filter((m) => m.status === 'open')
  // Units given but still with us (reserved / on the way) are not "at the hospital" yet.
  const atHospital = c.out_units.filter((u) => u.status?.value === 'on_standby')
  const notDelivered = c.out_units.filter((u) => u.status?.value !== 'on_standby')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/standby" className="text-sm text-slate-500 hover:underline">← Standby cases</Link>
          <h1 className="page-title flex flex-wrap items-center gap-3">
            Standby case #{c.id}
            <span className={`badge ${c.status === 'open' ? 'badge-blue' : 'badge-gray'}`}>{c.status}</span>
          </h1>
          <p className="text-sm text-slate-600">{c.hospital?.name}{c.doctor ? ` · ${c.doctor.name}` : ''} · opened {formatDate(c.opened_at)}{c.closed_at ? ` · closed ${formatDate(c.closed_at)}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(c.can.give || (c.give_blocker && can('standby.update'))) && (
            <button onClick={() => setModal('give')} disabled={!c.can.give} title={c.give_blocker ?? ''} className="btn btn-primary">
              <Send size={16} /> {c.chain.length > 0 ? 'Give more standby units' : 'Give standby units'}
            </button>
          )}
          {c.can.replace && <button onClick={() => setModal('replace')} className="btn btn-secondary"><Repeat size={16} /> Replace (unit failed)</button>}
          {c.status === 'open' && can('standby.update') && (
            <button onClick={() => setModal('close')} disabled={!c.can.close} title={c.close_blocker ?? ''} className="btn btn-secondary">
              <CheckCircle2 size={16} /> Close case
            </button>
          )}
        </div>
      </div>
      {c.status === 'open' && c.close_blocker && <p className="text-sm text-slate-500">To close: {c.close_blocker}</p>}
      {c.status === 'open' && c.give_blocker && can('standby.update') && <p className="text-sm text-slate-500">To give more: {c.give_blocker}</p>}
      {c.status === 'open' && !c.outcome && !c.can.replace && c.out_units.some((u) => u.status?.value !== 'on_standby') && (
        <p className="text-sm text-slate-500">Replace (unit failed) is possible once every standby unit has reached the hospital.</p>
      )}

      {c.outcome === 'kept' && (
        <div className="card border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Their machine could not be repaired. The customer kept our standby unit
          {c.sale && (
            <>
              {' '}(sale{' '}
              {can('sales.view') ? <Link to={`/sales/${c.sale.id}`} className="link-action">#{c.sale.id}</Link> : `#${c.sale.id}`}
              {c.sale.invoice_no ? `, invoice ${c.sale.invoice_no}` : ''})
            </>
          )}
          ; their machine is ours now.
          {c.status === 'open' && c.out_units.length > 0 && ' Pick up the other standby units still out, then close the case.'}
        </div>
      )}

      {c.outcome === 'bought_back' && (
        <div className="card border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          Buyback: the customer took a new machine from our stock
          {c.sale && (
            <>
              {' '}(sale{' '}
              {can('sales.view') ? <Link to={`/sales/${c.sale.id}`} className="link-action">#{c.sale.id}</Link> : `#${c.sale.id}`}
              {c.sale.invoice_no ? `, invoice ${c.sale.invoice_no}` : ''})
            </>
          )}
          ; their machine is ours now and no more standby is needed.
          {c.status === 'open' && c.out_units.length > 0 &&
            ' Pick up the standby units still out (it can be done in the same trip as the new machine’s delivery), then close the case.'}
        </div>
      )}

      {/* Machine A cannot be repaired: 2 ways */}
      {c.status === 'open' && !c.outcome && can('standby.update') && c.out_units.length > 0 && (
        <div className="card space-y-2 p-4 text-sm">
          <h2 className="font-semibold">Machine cannot be repaired?</h2>
          <ol className="list-decimal space-y-2 pl-5 text-slate-700">
            <li>
              <span className="font-medium">The customer keeps our standby unit</span> (if they agree): a normal sale bill, the price can be 0.
              Their machine becomes ours.{' '}
              {c.can.keep ? (
                <Link to={`/standby/${c.id}/keep`} className="btn btn-primary btn-sm ml-1">Customer keeps standby (sale)</Link>
              ) : (
                <span className="text-xs text-slate-500">
                  {can('sales.create') && can('prices.view')
                    ? '(Possible once a standby unit is at the hospital and their machine is with us.)'
                    : '(Needs "sales.create" and "See prices".)'}
                </span>
              )}
            </li>
            <li>
              <span className="font-medium">They want their own machine back</span>: send it back as it is from its repair
              {c.repair ? <> (<Link to={`/repairs/${c.repair.id}`} className="link-action">Repair #{c.repair.id}</Link>)</> : ''}, and pick up our standby units
              below. Then close the case.
            </li>
          </ol>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-2 p-5 text-sm">
          <h2 className="font-semibold">Customer machine (A)</h2>
          {a && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/units/${a.id}`} className="link-action font-mono">{a.serial_no}</Link>
                <UnitStatusBadge status={a.status} />
              </div>
              <div>{a.product}{a.model_number ? ` · ${a.model_number}` : ''}</div>
              <div className="text-slate-600">Mfr serial {a.mfr_serial_no ?? '-'} · {a.bought_from_us ? 'Bought from us' : 'Bought outside'}</div>
              <WarrantyInfo warranty={a.warranty} />
              <p className="text-xs text-slate-500">The warranty keeps running during standby (no pause).</p>
              {c.repair && <Link to={`/repairs/${c.repair.id}`} className="link-action">Repair #{c.repair.id} ({c.repair.status}) →</Link>}
            </>
          )}
          {!a && c.machine_to_identify && (
            <>
              <span className="badge bg-amber-50 text-amber-700">Not identified yet</span>
              <div>{[c.machine_to_identify.product, c.machine_to_identify.description].filter(Boolean).join(' · ')}</div>
              <p className="text-xs text-slate-500">Booked before we knew the machine. Identify it on its repair job when it reaches the office.</p>
              {c.repair && <Link to={`/repairs/${c.repair.id}`} className="link-action">Repair #{c.repair.id} ({c.repair.status}) →</Link>}
            </>
          )}
        </div>
        <div className="card p-5 text-sm">
          <h2 className="mb-2 font-semibold">Standby chain</h2>
          {c.chain.length === 0 && <p className="text-slate-500">No standby unit given yet.</p>}
          {atHospital.length > 0 && <p className="mb-2 text-xs text-slate-500">At the hospital now: {atHospital.map((u) => u.serial_no).join(', ')}</p>}
          {notDelivered.length > 0 && (
            <p className="mb-2 text-xs text-amber-700">Not delivered yet: {notDelivered.map((u) => u.serial_no).join(', ')}. Use Deliver below.</p>
          )}
          {c.out_accessories?.length > 0 && (
            <p className="mb-2 text-xs text-slate-500">Accessories out: {c.out_accessories.map((x) => `${x.product} x${x.pending}`).join(', ')}</p>
          )}
          <ol className="space-y-3">
            {c.chain.map((m, idx) => (
              <li key={m.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500">{String.fromCharCode(66 + idx)}</span>
                  <span className="text-xs text-slate-500">#{m.id}</span>
                  {m.is_overdue && <span className="badge bg-red-50 text-red-700">Overdue</span>}
                  {m.replaces_id && <span className="text-xs text-slate-500">replaces #{m.replaces_id}</span>}
                </div>
                <ul className="mt-1 space-y-1">
                  {m.units.map((u) => (
                    <li key={u.id} className="flex flex-wrap items-center gap-2">
                      {can('units.view') ? (
                        <Link to={`/units/${u.id}`} className="link-action font-mono">{u.serial_no}</Link>
                      ) : (
                        <span className="font-mono">{u.serial_no}</span>
                      )}
                      <span className="text-slate-600">{u.product}</span>
                      <UnitStatusBadge status={u.status} />
                      {u.failed && <span className="badge bg-red-50 text-red-700" title={u.failure_note ?? ''}>Failed</span>}
                      {u.returned && <span className="badge badge-gray">Back</span>}
                      {u.sold && <span className="badge badge-green">Kept by the customer</span>}
                    </li>
                  ))}
                </ul>
                {m.accessories?.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                    {m.accessories.map((x) => (
                      <li key={x.item_id}>
                        {x.product} x{x.qty}
                        {x.returned_qty > 0 && ` · ${x.returned_qty} back`}
                        {x.missing_qty > 0 && <span className="text-red-600"> · {x.missing_qty} missing</span>}
                        {x.outcome === 'sold' && ' · kept by the customer'}
                        {x.outcome === 'transferred' && ' · moved to the replacement'}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-1 text-xs text-slate-500">
                  {formatDate(m.start_date)}{m.expected_return_date ? ` · expected back ${formatDate(m.expected_return_date)}` : ''}
                  {m.closed_on ? ` · back ${formatDate(m.closed_on)}` : ''}
                  {m.units.filter((u) => u.failure_note).map((u) => ` · ${u.serial_no}: ${u.failure_note}`).join('')}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {c.notes && <div className="card p-5 text-sm"><h2 className="mb-1 font-semibold">Notes</h2><p className="whitespace-pre-line">{c.notes}</p></div>}

      {can('dispatches.view') && openMoves.map((m) => (
        <div key={m.id}>
          <h3 className="mb-2 text-sm font-medium text-slate-600">
            Standby #{m.id}: {m.units.map((u) => u.serial_no).join(', ')}
            {m.units.some((u) => u.failed && !u.returned) ? ' (failed unit: pick it up)' : ''}
          </h3>
          <MovementDispatches movementId={m.id} />
        </div>
      ))}

      {(modal === 'give' || modal === 'replace') && <UnitModal caseId={c.id} replace={modal === 'replace'} outUnits={c.out_units} onClose={() => setModal(null)} />}
      {modal === 'close' && (
        <ReasonModal
          title="Close standby case"
          intro="Machine A is back with the customer and no standby unit is out."
          label="Closing note"
          minLength={0}
          confirmText="Close case"
          onSubmit={async (notes) => {
            await closeCase({ id: c.id, notes: notes || null }).unwrap()
            toast.success('Standby case closed.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}

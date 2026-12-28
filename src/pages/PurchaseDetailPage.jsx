import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IndianRupee, Printer } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useGetPurchaseQuery, useUpdatePurchaseCostsMutation } from '../../features/inventory/inventoryApi'
import LinePricesModal from '../componenets/sales/LinePricesModal'
import UnitStatusBadge from '../componenets/inventory/UnitStatusBadge'
import { formatDate, money, openFile } from '../lib/download'

/** Costs not known when the purchase was entered (or a correction); the totals are worked out again. */
function CostsModal({ purchase, onClose }) {
  const [save, { isLoading }] = useUpdatePurchaseCostsMutation()
  const lines = purchase.items.map((i) => ({
    id: i.id,
    title: `${i.product.name}${i.product.model_number ? ` (${i.product.model_number})` : ''}`,
    sub: `Qty ${i.qty}`,
    qty: i.qty,
    value: i.unit_cost,
  }))

  const submit = async (items) => {
    await save({ id: purchase.id, items }).unwrap()
    toast.success('Costs saved.')
  }

  return (
    <LinePricesModal
      title={purchase.costs_pending ? 'Add costs' : 'Edit costs'}
      intro="Cost of one piece on each line, from the supplier's invoice. A box can stay empty if it is still not known."
      lines={lines}
      field="unit_cost"
      label="Unit cost (₹)"
      onSubmit={submit}
      saving={isLoading}
      onClose={onClose}
      submitLabel={() => 'Save costs'}
    />
  )
}

export default function PurchaseDetailPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const showCost = can('prices.view')
  const [printing, setPrinting] = useState(null)
  const [costing, setCosting] = useState(false)

  const { data, isLoading, isError, refetch } = useGetPurchaseQuery(id)
  const p = data?.data

  const print = async (key, url) => {
    setPrinting(key)
    try {
      await openFile(url)
    } catch {
      // the interceptor has already shown the toast
    } finally {
      setPrinting(null)
    }
  }

  if (isLoading) return <p className="text-slate-500">Loading...</p>
  if (isError || !p) {
    return (
      <div className="card p-6">
        <p className="text-red-600">Could not load this purchase.</p>
        <button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button>
      </div>
    )
  }

  const unitCount = p.items.reduce((n, i) => n + i.units.length, 0)
  const packCount = p.items.reduce((n, i) => n + (i.pack_count ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/purchases" className="text-sm text-slate-500 hover:underline">← Purchases</Link>
          <h1 className="page-title">
            {p.manufacturer?.name ?? p.supplier_name} · {p.invoice_no}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
        {p.can?.edit_costs && (
          <button onClick={() => setCosting(true)} className={`btn ${p.costs_pending ? 'btn-primary' : 'btn-secondary'}`}>
            <IndianRupee size={16} /> {p.costs_pending ? 'Add costs' : 'Edit costs'}
          </button>
        )}
        {unitCount > 0 && (
          <button
            onClick={() => print('all', `/purchases/${p.id}/labels`)}
            disabled={printing !== null}
            className="btn btn-primary"
          >
            <Printer size={16} /> {printing === 'all' ? 'Preparing...' : `Print all labels (${unitCount})`}
          </button>
        )}
        {packCount > 0 && (
          <button
            onClick={() => print('packs', `/purchases/${p.id}/labels?packs=1`)}
            disabled={printing !== null}
            className={`btn ${unitCount > 0 ? 'btn-secondary' : 'btn-primary'}`}
          >
            <Printer size={16} /> {printing === 'packs' ? 'Preparing...' : `Print pack labels (${packCount})`}
          </button>
        )}
        </div>
      </div>

      {showCost && p.costs_pending && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          <span className="font-medium">Costs pending.</span> Some lines were saved without a cost, so the total is not complete.
          {p.can?.edit_costs ? ' Press "Add costs" when they are known.' : ''}
        </div>
      )}

      <div className="card grid gap-4 p-5 text-sm sm:grid-cols-4">
        <div>
          <div className="text-slate-500">Invoice date</div>
          <div className="font-medium">{formatDate(p.invoice_date)}</div>
        </div>
        <div>
          <div className="text-slate-500">Entered by</div>
          <div className="font-medium">{p.created_by ?? '-'}</div>
        </div>
        {showCost && (
          <div>
            <div className="text-slate-500">Total cost</div>
            <div className="font-medium">{money(p.total_cost)}</div>
          </div>
        )}
        {p.notes && (
          <div className="sm:col-span-4">
            <div className="text-slate-500">Notes</div>
            <div className="whitespace-pre-line">{p.notes}</div>
          </div>
        )}
      </div>

      {p.items.map((item) => (
        <div key={item.id} className="card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
            <div>
              <span className="font-semibold">{item.product.name}</span>
              <span className="ml-2 text-sm text-slate-500">
                {item.product.model_number} · {item.product.manufacturer}
              </span>
            </div>
            <div className="text-sm text-slate-600">
              Qty {item.qty}
              {showCost && (
                <>
                  {item.unit_cost == null ? (
                    <span className="text-amber-700"> · cost not set</span>
                  ) : (
                    <>
                      {' '}× {money(item.unit_cost)} = <span className="font-medium">{money(item.line_total)}</span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {item.product.type === 'batch' ? (
            <div className="px-5 py-3 text-sm">
              <p className="text-slate-500">
                Added to accessories stock: {item.pack_count} {item.pack_count === 1 ? 'pack' : 'packs'}, each with its own code and QR label.
              </p>
              {item.packs?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.packs.map((pk) => (
                    <span key={pk.id} className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                      {pk.code}
                      {pk.status !== 'in_stock' && <span className="font-sans text-[11px] text-slate-500">· {pk.status_label}</span>}
                    </span>
                  ))}
                  {item.pack_count > item.packs.length && (
                    <span className="text-xs text-slate-500">+{item.pack_count - item.packs.length} more</span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="px-5 py-2">Our serial</th>
                  <th className="px-5 py-2">Manufacturer serial</th>
                  <th className="px-5 py-2">Status</th>
                  <th className="px-5 py-2 text-right">Label</th>
                </tr>
              </thead>
              <tbody>
                {item.units.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="px-5 py-2 font-mono">
                      <Link to={`/units/${u.id}`} className="link-action">{u.serial_no}</Link>
                    </td>
                    <td className="px-5 py-2 font-mono text-slate-600">{u.mfr_serial_no}</td>
                    <td className="px-5 py-2"><UnitStatusBadge status={u.status} /></td>
                    <td className="px-5 py-2 text-right">
                      <button
                        onClick={() => print(u.id, `/units/${u.id}/label`)}
                        disabled={printing !== null}
                        className="link-action"
                      >
                        {printing === u.id ? '...' : 'Print'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      ))}

      {costing && <CostsModal purchase={p} onClose={() => setCosting(false)} />}
    </div>
  )
}

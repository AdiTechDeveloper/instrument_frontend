import { Plus, Search, Trash2, X } from 'lucide-react'

import { useGetProductOptionsQuery, useLazyLookupUnitQuery } from '../../../features/inventory/inventoryApi'
import UnitStatusBadge from '../inventory/UnitStatusBadge'
import { blockedWhy, MAX_OLD_MACHINES, newOldMachine } from '../../lib/buyback'

const Err = ({ msg }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null)

/**
 * Direct exchange (buyback with no repair job): the customer's old machine(s). Each one is searched by serial (a known
 * machine of the hospital) or registered (product + manufacturer serial; our serial and label on save). Where it is
 * now: here at the office (ours at once) or at the hospital (collected, also with the delivery of the new machine,
 * and ours when it reaches the office). Then: a check first, or stock.
 */
export default function DirectOldMachines({ machines, setMachines, hospitalId, errors, clearError }) {
  const { data: products } = useGetProductOptionsQuery({ type: 'serialized', is_active: true })
  const [lookup] = useLazyLookupUnitQuery()
  const patch = (i, p) => setMachines((list) => list.map((m, j) => (j === i ? { ...m, ...p } : m)))
  const reset = (i) => patch(i, { unit: null, newUnit: null, searched: null, matches: [], query: '' })

  const runSearch = async (i) => {
    const q = machines[i].query.trim()
    if (!q) return
    patch(i, { unit: null, newUnit: null, searching: true })
    clearError(`machines.${i}.unit_id`)
    try {
      const res = await lookup(q).unwrap()
      const found = res.data ?? []
      patch(i, {
        searched: q,
        matches: found.length > 1 ? found : [],
        searching: false,
        unit: found.length === 1 ? found[0] : null,
        newUnit: found.length === 0 ? { product_id: '', mfr_serial_no: q } : null,
      })
    } catch {
      patch(i, { searched: null, searching: false })
    }
  }

  return (
    <div className="card space-y-3 border-sky-200 bg-sky-50/60 p-5 text-sm">
      <p>
        <span className="font-medium">Direct exchange (no repair job).</span> The customer gives the old machine(s) below and takes
        the new machine(s) from our stock. An old machine here at the office becomes ours now; one still at the hospital is
        collected (also in the same trip as the new machine) and becomes ours when it reaches the office.
      </p>
      <Err msg={errors.machines} />

      {machines.map((m, i) => {
        const why = m.unit ? blockedWhy(m.unit, hospitalId) : null
        return (
          <div key={m.key} className="space-y-3 rounded-lg border border-sky-200 bg-white/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Old machine {machines.length > 1 ? i + 1 : ''}</span>
              {machines.length > 1 && (
                <button type="button" onClick={() => setMachines((l) => l.filter((_, j) => j !== i))} className="btn btn-secondary btn-sm">
                  <Trash2 size={14} /> Remove
                </button>
              )}
            </div>

            {!m.unit && !m.newUnit && (
              <div>
                <div className="flex gap-2">
                  <input
                    value={m.query}
                    onChange={(e) => patch(i, { query: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        runSearch(i)
                      }
                    }}
                    maxLength={100}
                    placeholder="Scan QR or type our serial / manufacturer serial"
                    aria-label="Old machine serial"
                    className={`input font-mono ${errors[`machines.${i}.unit_id`] ? 'input-error' : ''}`}
                  />
                  <button type="button" onClick={() => runSearch(i)} disabled={m.searching || !m.query.trim()} className="btn btn-secondary">
                    <Search size={16} /> {m.searching ? 'Searching...' : 'Search'}
                  </button>
                </div>
                <Err msg={errors[`machines.${i}.unit_id`]} />
                <button
                  type="button"
                  onClick={() => patch(i, { newUnit: { product_id: '', mfr_serial_no: m.query.trim() } })}
                  className="mt-2 text-sm text-brand-700 hover:underline"
                >
                  Not in the system? Register it (bought outside)
                </button>
                {m.matches.length > 1 && (
                  <div className="mt-3 space-y-2">
                    <p className="text-slate-600">Several machines match. Pick one:</p>
                    {m.matches.map((u) => (
                      <button
                        type="button"
                        key={u.id}
                        onClick={() => patch(i, { unit: u, matches: [] })}
                        className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left hover:bg-slate-50"
                      >
                        <span><span className="font-mono">{u.serial_no}</span> · {u.product?.name}</span>
                        <UnitStatusBadge status={u.status} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {m.unit && (
              <div className="rounded-lg border bg-slate-50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold">{m.unit.serial_no}</span>
                      <UnitStatusBadge status={m.unit.status} />
                    </div>
                    <div>{m.unit.product?.name}{m.unit.product?.manufacturer?.name ? ` · ${m.unit.product.manufacturer.name}` : ''}</div>
                    <div className="text-xs text-slate-500">
                      Mfr serial <span className="font-mono">{m.unit.mfr_serial_no}</span>
                      {m.unit.owner_hospital ? ` · owner ${m.unit.owner_hospital.name}` : ''}
                    </div>
                  </div>
                  <button type="button" onClick={() => reset(i)} className="btn btn-secondary btn-sm"><X size={14} /> Change</button>
                </div>
                {why && <p className="mt-2 text-red-600">{why}</p>}
                <Err msg={!why ? errors[`machines.${i}.unit_id`] : null} />
              </div>
            )}

            {m.newUnit && (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-amber-800">
                    {m.searched ? `No machine found for "${m.searched}". ` : ''}Register it as the hospital's machine; our serial and label are made on save.
                  </p>
                  <button type="button" onClick={() => reset(i)} className="btn btn-secondary btn-sm"><Search size={14} /> Search again</button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label mb-1.5 block" htmlFor={`old-product-${m.key}`}>Product</label>
                    <select
                      id={`old-product-${m.key}`}
                      value={m.newUnit.product_id}
                      onChange={(e) => (patch(i, { newUnit: { ...m.newUnit, product_id: e.target.value } }), clearError(`machines.${i}.product_id`))}
                      className={`input ${errors[`machines.${i}.product_id`] ? 'input-error' : ''}`}
                    >
                      <option value="">Select product</option>
                      {(products?.data ?? []).map((p) => <option key={p.value} value={p.value}>{p.label} — {p.manufacturer}</option>)}
                    </select>
                    <Err msg={errors[`machines.${i}.product_id`]} />
                  </div>
                  <div>
                    <label className="label mb-1.5 block" htmlFor={`old-serial-${m.key}`}>Manufacturer serial</label>
                    <input
                      id={`old-serial-${m.key}`}
                      value={m.newUnit.mfr_serial_no}
                      onChange={(e) => (patch(i, { newUnit: { ...m.newUnit, mfr_serial_no: e.target.value.replace(/\s/g, '') } }), clearError(`machines.${i}.mfr_serial_no`))}
                      maxLength={100}
                      className={`input font-mono ${errors[`machines.${i}.mfr_serial_no`] ? 'input-error' : ''}`}
                    />
                    <Err msg={errors[`machines.${i}.mfr_serial_no`]} />
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="label mb-1">Where is it now?</div>
                <label className="flex items-center gap-2">
                  <input type="radio" name={`old-where-${m.key}`} checked={m.withUs} onChange={() => patch(i, { withUs: true })} />
                  Here at the office (brought in)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name={`old-where-${m.key}`} checked={!m.withUs} onChange={() => patch(i, { withUs: false })} />
                  At the hospital: collect it (also with the delivery)
                </label>
              </div>
              <div>
                <div className="label mb-1">{m.withUs ? 'Now' : 'When it reaches the office'}</div>
                <label className="flex items-center gap-2">
                  <input type="radio" name={`old-to-${m.key}`} checked={m.to === 'repair'} onChange={() => patch(i, { to: 'repair' })} />
                  Repair check (under repair; later stock, vendor or scrap)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name={`old-to-${m.key}`} checked={m.to === 'stock'} onChange={() => patch(i, { to: 'stock' })} />
                  Stock (it works)
                </label>
              </div>
            </div>
          </div>
        )
      })}

      {machines.length < MAX_OLD_MACHINES && (
        <button type="button" onClick={() => setMachines((l) => [...l, newOldMachine()])} className="btn btn-secondary btn-sm">
          <Plus size={14} /> Add another old machine
        </button>
      )}
    </div>
  )
}

import { useState } from 'react'

import Modal from '../ui/Modal'
import { money } from '../../lib/download'
import { numberRange } from '../../lib/inputFilters'
import { hasPrice, isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from '../../lib/price'

const PRICE_FILTER = numberRange({ max: 99999999.99, decimals: 2 })

/**
 * Prices (or purchase costs) entered later, one box per line. A box may stay empty (still not known).
 * lines: [{ id, title, sub?, qty, value }] (value: the saved price or null). field: the API key, 'unit_price' | 'unit_cost'.
 * onSubmit(items, allPriced) sends the request and returns its promise; throw { handled: true } to stop without a message
 * (the parent showed its own). A 422 is shown under the line (items.N.field) or above the buttons.
 * children: more fields (invoice date, bill numbers...). note(allPriced): the text next to the total.
 */
export default function LinePricesModal({ title, intro, lines, field = 'unit_price', label = 'Price (₹, before GST)', onSubmit, saving, onClose, submitLabel, note, children }) {
  const [values, setValues] = useState(() => Object.fromEntries(lines.map((l) => [l.id, l.value == null ? '' : String(l.value)])))
  const [errors, setErrors] = useState({})

  const allPriced = lines.every((l) => hasPrice(values[l.id]))
  const total = lines.reduce((s, l) => s + (Number(values[l.id]) || 0) * (Number(l.qty) || 1), 0)

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    lines.forEach((l, k) => {
      if (!isOptionalMoney(values[l.id])) errs[`items.${k}.${field}`] = OPTIONAL_PRICE_ERROR
    })
    setErrors(errs)
    if (Object.keys(errs).length) return
    try {
      await onSubmit(lines.map((l) => ({ id: l.id, [field]: priceOrNull(values[l.id]) })), allPriced)
      onClose()
    } catch (err) {
      if (err?.handled) return
      const list = err?.data?.errors
      setErrors(list ? Object.fromEntries(Object.entries(list).map(([k, v]) => [k, v[0]])) : { general: err?.data?.message ?? 'Could not save. Try again.' })
    }
  }

  const lineError = (k) => errors[`items.${k}.${field}`] ?? errors[`items.${k}.id`]
  const general = Object.entries(errors).filter(([k]) => !/^items\.\d+\./.test(k)).map(([, v]) => v)

  return (
    <Modal title={title} onClose={onClose} locked={saving}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {intro && <p className="text-sm text-slate-600">{intro}</p>}
        <div className="divide-y rounded-lg border">
          {lines.map((l, k) => (
            <div key={l.id} className="grid items-start gap-3 p-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <div className="text-sm font-medium text-slate-900">{l.title}</div>
                {l.sub && <div className="text-xs text-slate-500">{l.sub}</div>}
              </div>
              <div className="sm:col-span-5">
                <label htmlFor={`line-price-${l.id}`} className="label mb-1 block">{label}</label>
                <input
                  id={`line-price-${l.id}`}
                  inputMode="decimal"
                  placeholder="Not known yet"
                  value={values[l.id]}
                  onChange={(e) => (setValues((v) => ({ ...v, [l.id]: PRICE_FILTER.fn(e.target.value) })), setErrors({}))}
                  className={`input ${lineError(k) ? 'input-error' : ''}`}
                />
                {Number(l.qty) > 1 && <p className="mt-1 text-xs text-slate-500">Each · {l.qty} pcs = {money((Number(values[l.id]) || 0) * Number(l.qty))}</p>}
                {lineError(k) && <p className="mt-1 text-xs text-red-600">{lineError(k)}</p>}
              </div>
            </div>
          ))}
        </div>

        {children}

        <div className="text-sm">
          <p>Total (before GST): <span className="font-semibold">{money(total)}</span></p>
          {note && <p className="mt-1 text-xs text-slate-500">{note(allPriced)}</p>}
        </div>
        {general.map((m) => <p key={m} className="text-sm text-red-600" role="alert">{m}</p>)}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Saving...' : (submitLabel?.(allPriced) ?? 'Save prices')}</button>
        </div>
      </form>
    </Modal>
  )
}

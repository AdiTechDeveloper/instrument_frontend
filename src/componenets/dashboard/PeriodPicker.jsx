import { useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react'

import { todayISO } from '../../lib/sales'
import { MAX_DAYS, PRESETS, daysBetween, periodText, presetOf, presetRange, shiftPeriod } from '../../lib/dashboard'

/**
 * Dashboard period: quick chips (Today, 7 days, This month...) or own dates (Custom).
 * < > move back / forward by the same number of days. onChange(from, to).
 */
export default function PeriodPicker({ from, to, onChange, busy = false }) {
  const today = todayISO()
  const active = presetOf(from, to, today)
  const [custom, setCustom] = useState(false)
  const [draft, setDraft] = useState({ from, to })
  const [error, setError] = useState('')

  const prev = shiftPeriod(from, to, -1, today)
  const next = to < today ? shiftPeriod(from, to, 1, today) : null

  const openCustom = () => {
    setDraft({ from, to })
    setError('')
    setCustom((v) => !v)
  }

  const applyCustom = (e) => {
    e.preventDefault()
    if (!draft.from || !draft.to) return setError('Choose both dates.')
    if (draft.from > draft.to) return setError('"From" must be on or before "To".')
    if (draft.to > today) return setError('Dates cannot be in the future.')
    if (daysBetween(draft.from, draft.to) > MAX_DAYS) return setError('Choose at most 2 years.')
    setError('')
    setCustom(false)
    onChange(draft.from, draft.to)
  }

  const chip = (on) =>
    `shrink-0 rounded-md px-2.5 py-1 text-xs transition ${on ? 'bg-brand-600 font-medium text-white' : 'text-slate-600 hover:bg-slate-100'}`

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="Period">
          {PRESETS.map((p) => (
            <button key={p.key} type="button" aria-pressed={active === p.key} className={chip(active === p.key)} onClick={() => { setCustom(false); onChange(...presetRange(p.key, today)) }}>
              {p.label}
            </button>
          ))}
          <button type="button" aria-pressed={!active} aria-expanded={custom} className={`${chip(!active)} ${custom && active ? 'bg-slate-100' : ''} inline-flex items-center gap-1`} onClick={openCustom}>
            <CalendarRange size={13} aria-hidden /> Custom
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
          <button type="button" className="rounded-l-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40" onClick={() => prev && onChange(...prev)} disabled={!prev} aria-label="Previous period" title="Previous period">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[11rem] px-2 text-center text-sm font-medium text-slate-800" aria-live="polite">
            {periodText(from, to)}
          </span>
          <button type="button" className="rounded-r-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40" onClick={() => next && onChange(...next)} disabled={!next} aria-label="Next period" title="Next period">
            <ChevronRight size={16} />
          </button>
        </div>
        <span className="text-xs text-slate-500">
          {daysBetween(from, to)} day{daysBetween(from, to) === 1 ? '' : 's'}
          {busy && ' · updating…'}
        </span>
      </div>

      {custom && (
        <form onSubmit={applyCustom} className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <label className="text-xs text-slate-600">
            From
            <input type="date" className="input mt-1 block py-1.5" value={draft.from} max={today} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} />
          </label>
          <label className="text-xs text-slate-600">
            To
            <input type="date" className="input mt-1 block py-1.5" value={draft.to} min={draft.from || undefined} max={today} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
          </label>
          <button type="submit" className="btn btn-primary btn-sm">Show</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCustom(false)}>Cancel</button>
          {error && <p className="w-full text-xs text-red-600" role="alert">{error}</p>}
        </form>
      )}
    </div>
  )
}

import { useState } from 'react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import useExtendEndDate from '../../hooks/useExtendEndDate'
import { formatDate } from '../../lib/download'

const iso = (d) => d.toISOString().slice(0, 10)
const today = () => iso(new Date())
const plusDays = (from, n) => {
  const d = new Date(`${from}T00:00:00`)
  d.setDate(d.getDate() + n)
  return iso(d)
}

/**
 * New end date of a demo / emergency (kind 'demo' | 'emergency'): more days for the customer, or for the units that
 * stay after a partial pickup. The reminders move with it (server).
 */
export default function ExtendEndDateModal({ kind, id, currentEnd, onClose }) {
  const [extend, { isLoading }] = useExtendEndDate(kind)
  // Quick choices count from the current end (or from today when it has passed)
  const base = currentEnd && currentEnd > today() ? currentEnd : today()
  const [date, setDate] = useState(plusDays(base, 7))
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!date || date < today()) return setError('The new end date cannot be in the past.')
    if (date === currentEnd) return setError('That is already the end date.')
    try {
      await extend({ id, expected_return_date: date, reason: reason.trim() || undefined }).unwrap()
      toast.success(`End date is now ${formatDate(date)}. The reminders moved with it.`)
      onClose()
    } catch (err) {
      setError(err?.data?.errors?.expected_return_date?.[0] ?? err?.data?.errors?.reason?.[0] ?? err?.data?.message ?? 'Could not save. Try again.')
    }
  }

  return (
    <Modal title="Change end date" onClose={onClose} locked={isLoading} size="sm">
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-slate-600">
          Now ends on <span className="font-medium">{currentEnd ? formatDate(currentEnd) : '-'}</span>. Give more days, e.g. while the
          hospital decides about a unit that was not picked up.
        </p>
        <div>
          <label htmlFor={`extend-date-${id}`} className="label mb-1.5 block">New end date</label>
          <input
            id={`extend-date-${id}`}
            type="date"
            min={today()}
            value={date}
            onChange={(e) => (setDate(e.target.value), setError(''))}
            className={`input ${error ? 'input-error' : ''}`}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {[3, 7, 15, 30].map((n) => (
              <button key={n} type="button" onClick={() => (setDate(plusDays(base, n)), setError(''))} className="btn btn-secondary btn-sm">
                +{n} days
              </button>
            ))}
          </div>
          {error && <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>}
        </div>
        <div>
          <label htmlFor={`extend-reason-${id}`} className="label mb-1.5 block">Reason (optional)</label>
          <input
            id={`extend-reason-${id}`}
            value={reason}
            maxLength={300}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Doctor wants one more week"
            className="input"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Back</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save end date'}</button>
        </div>
      </form>
    </Modal>
  )
}

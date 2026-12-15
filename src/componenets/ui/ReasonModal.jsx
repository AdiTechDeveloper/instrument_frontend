import { useState } from 'react'
import useFocusFirstError from '../../hooks/useFocusFirstError'
import Modal from './Modal'

/**
 * "Reason likho" wala chhota modal (cancel, close...). onSubmit(text) promise de; error par uska message dikhta hai.
 * minLength 0 = reason optional.
 */
export default function ReasonModal({ title, intro, label = 'Reason', confirmText, cancelText = 'Back', danger = false, minLength = 5, onSubmit, onClose }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  useFocusFirstError(error)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (text.trim().length < minLength) return setError(`Write at least ${minLength} characters.`)
    setBusy(true)
    try {
      await onSubmit(text.trim())
      onClose()
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose} locked={busy} size="sm">
      <form onSubmit={submit} className="space-y-4">
        {intro && <p className="text-sm text-slate-600">{intro}</p>}
        <div>
          <label className="label mb-1.5 block">{label}{minLength === 0 ? ' (optional)' : ''}</label>
          <textarea rows={3} maxLength={500} value={text} onChange={(e) => (setText(e.target.value), setError(''))} className={`input ${error ? 'input-error' : ''}`} />
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">{cancelText}</button>
          <button type="submit" disabled={busy} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}>{busy ? 'Saving...' : confirmText}</button>
        </div>
      </form>
    </Modal>
  )
}

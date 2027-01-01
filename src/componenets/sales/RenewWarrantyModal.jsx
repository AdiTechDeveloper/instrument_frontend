import { useState } from 'react'
import toast from 'react-hot-toast'

import Modal from '../ui/Modal'
import VisitDatesInput from './VisitDatesInput'
import { formatDate } from '../../lib/download'
import { AMC_CHOICES, addDays, periodEnd, renewFrom, todayISO, visitDatesError } from '../../lib/sales'
import { useRenewWarrantyMutation } from '../../../features/sales/amcApi'
import SearchSelect from '../ui/SearchSelect'

const WARRANTY_RENEW_CHOICES = [6, 12, 24, 36]

const monthsOf = (choice, custom) => (choice === 'custom' ? Number(custom || 0) : Number(choice || 0))

/**
 * Renew the warranty and / or AMC. Running (or ended yesterday): continues without a gap, AMC visits already done
 * still count and new visits are added; already ended: a new period from today.
 * w: { id, warranty_start, warranty_end, amc_start, amc_end } (WarrantyResource ya AmcResource).
 */
export default function RenewWarrantyModal({ w, title, onClose }) {
  const hadAmc = Boolean(w.amc_end)
  const [wChoice, setWChoice] = useState('12')
  const [wCustom, setWCustom] = useState('')
  const [aChoice, setAChoice] = useState(hadAmc ? '12' : '')
  const [aCustom, setACustom] = useState('')
  const [services, setServices] = useState('')
  const [dates, setDates] = useState(null)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [renew, { isLoading }] = useRenewWarrantyMutation()

  const today = todayISO()
  const wm = monthsOf(wChoice, wCustom)
  const am = monthsOf(aChoice, aCustom)
  const visits = Number(services || 0)

  const wFrom = renewFrom(w.warranty_end, today)
  const wTo = wm > 0 ? periodEnd(wFrom, wm) : null
  // Running (or ended yesterday): continue without a gap
  const wContinues = Boolean(w.warranty_end && w.warranty_end >= addDays(today, -1))
  const aFrom = renewFrom(w.amc_end, today)
  const aTo = am > 0 ? periodEnd(aFrom, am) : null
  const aContinues = Boolean(hadAmc && w.amc_end >= addDays(today, -1))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (wm < 1 && am < 1) errs.warranty_months = 'Choose how long to renew the warranty and / or the AMC.'
    if (wChoice === 'custom' && (!Number.isInteger(wm) || wm < 1 || wm > 120)) errs.warranty_months = 'Warranty must be 1 to 120 months'
    if (aChoice === 'custom' && (!Number.isInteger(am) || am < 1 || am > 120)) errs.amc_months = 'AMC must be 1 to 120 months'
    if (!Number.isInteger(visits) || visits < 0 || visits > 24) errs.amc_services = '0 to 24 visits'
    if (am > 0 && visits > 0 && dates) {
      const msg = visitDatesError(dates, aFrom, aTo)
      if (msg) errs.amc_visit_dates = msg
    }
    setErrors(errs)
    if (Object.keys(errs).length) return

    try {
      await renew({
        id: w.id,
        warranty_months: wm,
        amc_months: am,
        amc_services: am > 0 ? visits : 0,
        ...(am > 0 && visits > 0 && dates ? { amc_visit_dates: dates } : {}),
        note: note.trim() || undefined,
      }).unwrap()
      toast.success('Renewed. New dates and reminders are set.')
      onClose()
    } catch (err) {
      const server = err?.data?.errors
      if (server) setErrors(Object.fromEntries(Object.entries(server).map(([k, v]) => [k, v[0]])))
      else setErrors({ root: err?.data?.message ?? 'Could not renew.' })
    }
  }

  return (
    <Modal title={title ?? 'Renew warranty / AMC'} onClose={onClose} locked={isLoading}>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
          <div><span className="text-slate-500">Warranty now:</span> {w.warranty_end ? `${formatDate(w.warranty_start)} – ${formatDate(w.warranty_end)}` : 'No warranty'}</div>
          <div><span className="text-slate-500">AMC now:</span> {hadAmc ? `${formatDate(w.amc_start)} – ${formatDate(w.amc_end)}` : 'No AMC'}</div>
        </div>

        {/* ---- Warranty */}
        <div className="space-y-2">
          <label className="label block">Renew warranty for</label>
          <div className="flex gap-2">
            <SearchSelect value={wChoice} onChange={(e) => setWChoice(e.target.value)} className={`input ${errors.warranty_months ? 'input-error' : ''}`}>
              <option value="">Don&apos;t renew the warranty</option>
              {WARRANTY_RENEW_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
              <option value="custom">Custom</option>
            </SearchSelect>
            {wChoice === 'custom' && (
              <input inputMode="numeric" placeholder="Months" value={wCustom} onChange={(e) => setWCustom(e.target.value.replace(/\D/g, '').slice(0, 3))} className="input w-24" />
            )}
          </div>
          {errors.warranty_months && <p className="text-xs text-red-600">{errors.warranty_months}</p>}
          {wTo && (
            <p className="text-xs text-slate-600">
              New warranty: <b>{formatDate(wContinues ? w.warranty_start : wFrom)} – {formatDate(wTo)}</b>
              {wContinues ? ' (continues without a gap)' : w.warranty_end ? ' (it had ended, so it starts today)' : ' (starts today)'}
            </p>
          )}
        </div>

        {/* ---- AMC */}
        <div className="space-y-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label mb-1.5 block">{hadAmc ? 'Renew AMC for' : 'Add an AMC for'}</label>
              <div className="flex gap-2">
                <SearchSelect value={aChoice} onChange={(e) => (setAChoice(e.target.value), setDates(null))} className={`input ${errors.amc_months ? 'input-error' : ''}`}>
                  <option value="">{hadAmc ? "Don't renew the AMC" : 'No AMC'}</option>
                  {AMC_CHOICES.map((m) => <option key={m} value={m}>{m} months</option>)}
                  <option value="custom">Custom</option>
                </SearchSelect>
                {aChoice === 'custom' && (
                  <input inputMode="numeric" placeholder="Months" value={aCustom} onChange={(e) => (setACustom(e.target.value.replace(/\D/g, '').slice(0, 3)), setDates(null))} className="input w-24" />
                )}
              </div>
              {errors.amc_months && <p className="mt-1 text-xs text-red-600">{errors.amc_months}</p>}
            </div>
            <div>
              <label className="label mb-1.5 block">Service visits in this period</label>
              <input
                inputMode="numeric"
                disabled={!aChoice}
                placeholder={aChoice ? 'e.g. 2' : 'Choose the AMC first'}
                value={services}
                onChange={(e) => (setServices(e.target.value.replace(/\D/g, '').slice(0, 2)), setDates(null))}
                className={`input ${errors.amc_services ? 'input-error' : ''}`}
              />
              {errors.amc_services && <p className="mt-1 text-xs text-red-600">{errors.amc_services}</p>}
            </div>
          </div>
          {aTo && (
            <p className="text-xs text-slate-600">
              {aContinues
                ? <>AMC continues without a gap until <b>{formatDate(aTo)}</b>. Visits already done still count; these visits are added from {formatDate(aFrom)}.</>
                : <>New AMC: <b>{formatDate(aFrom)} – {formatDate(aTo)}</b>{hadAmc ? ' (the old one had ended; its visits stay as history)' : ''}.</>}
            </p>
          )}
          {aTo && visits > 0 && (
            <VisitDatesInput from={aFrom} to={aTo} count={visits} value={dates} onChange={setDates} error={errors.amc_visit_dates} />
          )}
        </div>

        <div>
          <label className="label mb-1.5 block">Note (optional)</label>
          <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Paid by cheque no. 1234" className="input" />
        </div>

        <p className="text-xs text-slate-500">
          The expiry reminders move to the new end dates, and each new visit gets its own reminder.
        </p>
        {errors.root && <p className="text-sm text-red-600">{errors.root}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Cancel</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Renewing...' : 'Renew'}</button>
        </div>
      </form>
    </Modal>
  )
}

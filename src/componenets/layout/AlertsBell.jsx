import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'

import { useGetAlertsQuery } from '../../../features/messages/messagesApi'

const DOT = { danger: 'bg-red-500', warning: 'bg-amber-500', info: 'bg-sky-500' }

// Notification bell: overdue / ending demos, emergencies, standby, vendor repairs, warranty/AMC due, my jobs.
// The backend calculates them live; refreshed every 60 seconds.
export default function AlertsBell() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const { data } = useGetAlertsQuery(undefined, { pollingInterval: 60000, refetchOnFocus: true })
  const alerts = data?.data ?? []
  const urgent = alerts.filter((a) => a.severity === 'danger').length

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
        <Bell size={20} />
        {alerts.length > 0 && (
          <span className={`absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white ${urgent ? 'bg-red-600' : 'bg-amber-500'}`}>
            {alerts.length > 99 ? '99+' : alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-pop absolute right-0 z-50 mt-2 w-80 rounded-xl border bg-white shadow-lg sm:w-96">
          <div className="border-b px-4 py-3 text-sm font-semibold">Alerts {alerts.length > 0 && <span className="font-normal text-slate-500">({alerts.length})</span>}</div>
          <div className="max-h-96 overflow-y-auto">
            {alerts.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-500">Nothing needs attention right now.</p>}
            {alerts.map((a, i) => (
              <Link key={i} to={a.link} onClick={() => setOpen(false)} className="flex gap-3 border-b px-4 py-3 last:border-b-0 hover:bg-slate-50">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[a.severity] ?? DOT.info}`} />
                <span className="text-sm">
                  <span className="block font-medium text-slate-900">{a.title}</span>
                  {a.detail && <span className="block text-xs text-slate-500">{a.detail}</span>}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

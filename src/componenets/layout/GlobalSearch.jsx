import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Boxes, Building2, CornerDownLeft, FileText, Package, Search, ShoppingCart, Stethoscope, X } from 'lucide-react'

import { navGroups } from '../../config/navItems'
import usePermission from '../../hooks/usePermission'
import useDebounce from '../../hooks/useDebounce'
import { useGlobalSearchQuery } from '../../../features/search/searchApi'

// Page by the kind of movement the invoice belongs to
const MOVEMENT_PATH = {
  sale: 'sales', demo: 'demos', emergency: 'emergencies', repair_in: 'repairs', repair_out: 'vendor-repairs',
}

const GROUPS = [
  { key: 'units', title: 'Machines', icon: Boxes },
  { key: 'invoices', title: 'Invoices', icon: FileText },
  { key: 'purchases', title: 'Purchases', icon: ShoppingCart },
  { key: 'hospitals', title: 'Hospitals', icon: Building2 },
  { key: 'doctors', title: 'Doctors', icon: Stethoscope },
  { key: 'products', title: 'Products', icon: Package },
]

function pathFor(kind, hit, canViewUnits) {
  switch (kind) {
    case 'units':
      return canViewUnits ? `/units/${hit.id}` : `/scan?q=${encodeURIComponent(hit.title)}`
    case 'invoices':
      if (!hit.movement_id) return '/sales'
      return `/${MOVEMENT_PATH[hit.movement_type] ?? 'movements'}/${hit.movement_id}`
    case 'purchases':
      return `/purchases/${hit.id}`
    default:
      // Hospitals / doctors / products have no detail page: the list opens with the search filled in
      return `/${kind}?q=${encodeURIComponent(hit.title)}`
  }
}

/** Topbar search: page names, serial, invoice no, purchase, hospital, doctor, product. Opens with Ctrl+K or "/". */
export default function GlobalSearch() {
  const navigate = useNavigate()
  const { can, isSuperAdmin } = usePermission()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const debounced = useDebounce(q.trim(), 250)
  const { data, isFetching } = useGlobalSearchQuery(debounced, { skip: !open || debounced.length < 2 })

  // Keyboard: Ctrl/Cmd+K anywhere; "/" when not typing in a box
  useEffect(() => {
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const close = () => {
    setOpen(false)
    setQ('')
    setActive(0)
  }

  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return []
    const pages = navGroups
      .flatMap((g) => g.items)
      .filter((i) => (!i.superAdmin || isSuperAdmin) && (!i.permission || can(i.permission)) && i.label.toLowerCase().includes(term))
      .slice(0, 5)
      .map((i) => ({ key: `page-${i.to}`, group: 'Pages', icon: i.icon, title: i.label, subtitle: 'Open page', to: i.to }))
    const fromApi = debounced.length >= 2 && data?.data
      ? GROUPS.flatMap((g) =>
          (data.data[g.key] ?? []).map((hit) => ({
            key: `${g.key}-${hit.id}`,
            group: g.title,
            icon: g.icon,
            title: hit.title,
            subtitle: hit.subtitle,
            to: pathFor(g.key, hit, can('units.view')),
          }))
        )
      : []
    return [...pages, ...fromApi]
  }, [q, debounced, data, can, isSuperAdmin])

  const go = (r) => {
    close()
    navigate(r.to)
  }

  const onInputKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      go(results[active])
    } else if (e.key === 'Escape') {
      close()
    }
  }

  const waiting = q.trim().length >= 2 && (isFetching || debounced !== q.trim())

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-500 hover:border-slate-300 hover:text-slate-700 sm:w-64 sm:px-3"
        aria-label="Search"
        title="Search (Ctrl+K)"
      >
        <Search size={16} className="shrink-0" />
        <span className="hidden flex-1 text-left sm:block">Search...</span>
        <kbd className="hidden rounded border bg-slate-50 px-1.5 text-[10px] font-medium text-slate-400 lg:block">Ctrl K</kbd>
      </button>

      {/* Portal on body: the topbar's backdrop-blur would trap a fixed overlay inside it */}
      {open && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-3 pt-[10vh] backdrop-blur-sm"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <div className="animate-pop w-full max-w-xl overflow-hidden rounded-xl border bg-white shadow-xl">
            <div className="flex items-center gap-2 border-b px-4">
              <Search size={18} className="shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                maxLength={100}
                onChange={(e) => (setQ(e.target.value), setActive(0))}
                onKeyDown={onInputKey}
                placeholder="Serial, invoice no, hospital, doctor, product or page"
                className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
              <button onClick={close} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Close search">
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {!q.trim() && (
                <p className="px-3 py-6 text-center text-sm text-slate-500">
                  Type at least 2 letters. Use ↑ ↓ and Enter to open a result.
                </p>
              )}
              {q.trim() && results.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-slate-500">{waiting ? 'Searching...' : 'Nothing found.'}</p>
              )}
              {results.map((r, i) => (
                <div key={r.key}>
                  {(i === 0 || results[i - 1].group !== r.group) && (
                    <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase">{r.group}</p>
                  )}
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${i === active ? 'bg-brand-50' : ''}`}
                  >
                    <r.icon size={16} className="shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{r.title}</span>
                      {r.subtitle && <span className="block truncate text-xs text-slate-500">{r.subtitle}</span>}
                    </span>
                    {i === active && <CornerDownLeft size={14} className="shrink-0 text-slate-400" />}
                  </button>
                </div>
              ))}
              {waiting && results.length > 0 && <p className="px-3 py-2 text-xs text-slate-400">Searching...</p>}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

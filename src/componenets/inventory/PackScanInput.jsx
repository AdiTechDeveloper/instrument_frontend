import { useEffect, useRef, useState } from 'react'
import { Camera, ScanLine } from 'lucide-react'

import { useLazyLookupPackQuery } from '../../../features/inventory/inventoryApi'
import CameraScanner from './CameraScanner'

/**
 * Scan an accessory pack's QR label (USB scanner, camera, or type the code + Enter).
 * onPack(pack) gets the pack from the server; it returns an error text to show, or nothing when the pack was added.
 * Scans are handled one after another (a USB scanner can send the next code before the first one is looked up), and
 * each uses the latest onPack, so a quick second scan never works on an old list.
 */
export default function PackScanInput({ onPack, label = 'Scan a pack', hint }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [camera, setCamera] = useState(false)
  const [lookup, { isFetching }] = useLazyLookupPackQuery()
  const latest = useRef(onPack)
  useEffect(() => {
    latest.current = onPack
  })
  const queue = useRef(Promise.resolve())

  const run = async (c) => {
    try {
      const pack = (await lookup(c).unwrap()).data
      // Let the last scan's change render first, so latest.current sees it.
      await new Promise((r) => setTimeout(r, 0))
      const problem = latest.current(pack)
      if (problem) setError(problem)
      else setCode((now) => (now.trim().toUpperCase() === c.toUpperCase() ? '' : now))
    } catch (err) {
      setError(err?.status === 404 ? `No pack with code "${c}".` : 'Could not look up the pack.')
    }
  }

  const find = (text) => {
    const c = text.trim()
    if (!c) return
    setError('')
    queue.current = queue.current.then(() => run(c))
  }

  return (
    <div>
      <label className="label mb-1 block">{label}</label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <ScanLine size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={code}
            maxLength={40}
            placeholder="Pack code, e.g. OCUL-P-000012"
            onChange={(e) => (setCode(e.target.value), setError(''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                find(code)
              }
            }}
            className={`input pl-9 ${error ? 'input-error' : ''}`}
            aria-label="Pack code"
          />
        </div>
        <button type="button" onClick={() => find(code)} disabled={isFetching || !code.trim()} className="btn btn-secondary btn-sm">
          {isFetching ? '...' : 'Add'}
        </button>
        <button type="button" onClick={() => setCamera(true)} className="btn btn-secondary btn-sm" aria-label="Scan with camera">
          <Camera size={14} />
        </button>
      </div>
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {camera && <CameraScanner onScan={(t) => find(t)} onClose={() => setCamera(false)} />}
    </div>
  )
}

/** The codes scanned on one line, each with a remove button. */
export function PackCodes({ codes, onRemove }) {
  if (!codes?.length) return null
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {codes.map((c) => (
        <span key={c} className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
          {c}
          {onRemove && (
            <button type="button" onClick={() => onRemove(c)} className="text-slate-400 hover:text-red-600" aria-label={`Remove pack ${c}`}>
              ×
            </button>
          )}
        </span>
      ))}
    </div>
  )
}

import { useState } from 'react'
import { Table2, BarChart3 } from 'lucide-react'

/**
 * Har chart ka dabba: title, chhota subtitle, aur "Table" button (chart ka table wala roop: har value bina hover ke
 * padhi ja sake). table = { columns: [..], rows: [[..], ..] }. busy = naya data aa raha hai (purana chart halka dikhta hai).
 */
export default function ChartCard({ title, subtitle, table, busy = false, action, children, className = '' }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <figure className={`card m-0 flex min-w-0 flex-col p-4 ${className}`}>
      <figcaption className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {action}
          {table && (
            <button
              type="button"
              onClick={() => setAsTable((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              aria-pressed={asTable}
            >
              {asTable ? <BarChart3 size={14} /> : <Table2 size={14} />} {asTable ? 'Chart' : 'Table'}
            </button>
          )}
        </div>
      </figcaption>
      <div className={`flex-1 transition-opacity ${busy ? 'opacity-50' : ''}`}>
        {asTable && table ? (
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  {table.columns.map((c, i) => (
                    <th key={c} className={`py-1.5 pr-3 font-medium ${i > 0 ? 'text-right' : ''}`}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, ri) => (
                  <tr key={ri} className="border-t border-slate-100">
                    {r.map((cell, i) => (
                      <td key={i} className={`py-1.5 pr-3 ${i > 0 ? 'text-right tabular-nums' : ''}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </figure>
  )
}

/** Chart ke upar tooltip: value pehle (bold), naam baad mein. x / y = container ke andar px. */
export function ChartTooltip({ x, y, width, children }) {
  const flip = x > width - 170
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 min-w-32 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
      style={{ left: flip ? undefined : x + 12, right: flip ? width - x + 12 : undefined, top: Math.max(0, y - 10) }}
    >
      {children}
    </div>
  )
}

/** Tooltip / legend mein series ki pehchaan: chhoti line (line chart) ya square (bars) */
export function SeriesKey({ color, shape = 'line' }) {
  return shape === 'line' ? (
    <span className="inline-block h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} />
  ) : (
    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />
  )
}

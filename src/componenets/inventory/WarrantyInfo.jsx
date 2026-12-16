import { formatDate } from '../../lib/download'
import { todayISO } from '../../lib/sales'

// AMC badge: running / not started yet / ended
function amcBadge(w) {
  if (w.under_amc) return ['badge-green', 'Active']
  if (w.amc_start && w.amc_start > todayISO()) return ['badge-blue', 'Starts later']
  return ['badge-gray', 'Expired']
}

// Small warranty / AMC box. warranty null = "No warranty record".
export default function WarrantyInfo({ warranty }) {
  if (!warranty) {
    return <p className="text-sm text-slate-500">No warranty record.</p>
  }

  const [amcCls, amcText] = amcBadge(warranty)

  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-slate-500">Warranty:</span>
        {warranty.warranty_end ? (
          <>
            <span className="whitespace-nowrap">
              {formatDate(warranty.warranty_start)} – {formatDate(warranty.warranty_end)}
            </span>
            <span className={`badge ${warranty.under_warranty ? 'badge-green' : 'badge-gray'}`}>
              {warranty.under_warranty ? 'Under warranty' : 'Expired'}
            </span>
          </>
        ) : (
          <span className="badge badge-gray">No warranty</span>
        )}
      </div>
      {warranty.amc_end && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-slate-500">AMC:</span>
          <span className="whitespace-nowrap">
            {formatDate(warranty.amc_start)} – {formatDate(warranty.amc_end)}
          </span>
          <span className={`badge ${amcCls}`}>{amcText}</span>
        </div>
      )}
      {warranty.amc_end && warranty.amc_services_total > 0 && (
        <div className="text-xs text-slate-600">
          AMC visits: {warranty.amc_services_used} of {warranty.amc_services_total} done,{' '}
          <span className="font-medium text-slate-900">{warranty.amc_services_left ?? warranty.amc_services_total - warranty.amc_services_used} left</span>
          {warranty.next_amc_visit_due && ` · next due ${formatDate(warranty.next_amc_visit_due)}`}
        </div>
      )}
    </div>
  )
}

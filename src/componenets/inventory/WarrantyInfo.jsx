import { formatDate } from '../../lib/download'

// Warranty / AMC ka chhota box. warranty null ho to "No warranty record".
export default function WarrantyInfo({ warranty }) {
  if (!warranty) {
    return <p className="text-sm text-slate-500">No warranty record.</p>
  }

  return (
    <div className="space-y-1 text-sm">
      <div className="flex items-center gap-2">
        <span className="text-slate-500">Warranty:</span>
        <span>
          {formatDate(warranty.warranty_start)} – {formatDate(warranty.warranty_end)}
        </span>
        <span className={`badge ${warranty.under_warranty ? 'badge-green' : 'badge-gray'}`}>
          {warranty.under_warranty ? 'Under warranty' : 'Expired'}
        </span>
      </div>
      {warranty.amc_end && (
        <div className="flex items-center gap-2">
          <span className="text-slate-500">AMC:</span>
          <span>
            {formatDate(warranty.amc_start)} – {formatDate(warranty.amc_end)}
          </span>
          <span className={`badge ${warranty.under_amc ? 'badge-green' : 'badge-gray'}`}>
            {warranty.under_amc ? 'Active' : 'Expired'}
          </span>
          {warranty.amc_services_total != null && (
            <span className="text-xs text-slate-500">
              {warranty.amc_services_used}/{warranty.amc_services_total} services used
            </span>
          )}
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { FileSpreadsheet, Play } from 'lucide-react'
import toast from 'react-hot-toast'

import { useGetReportListQuery, useLazyGetReportQuery } from '../../features/reports/reportsApi'
import { useGetVendorOptionsQuery } from '../../features/vendors/vendorsApi'
import { downloadFile } from '../lib/download'
import SearchSelect from '../componenets/ui/SearchSelect'

// Filters of each report. Reports with a period default to the start of this financial year until today (backend).
const FILTERS = {
  stock: ['status'],
  units_with_clients: [],
  warranty_expiring: ['days'],
  vendor_repairs: ['from', 'to', 'vendor_id'],
  sales: ['from', 'to'],
  unit_history: ['serial'],
}

const STATUS_OPTIONS = [
  ['in_stock', 'In stock'],
  ['in_stock,reserved', 'In stock + reserved'],
  ['under_repair', 'Under repair'],
  ['on_demo,on_standby,on_emergency', 'Out (demo / standby / emergency)'],
  ['sold', 'Sold'],
  ['all', 'All statuses'],
]

export default function ReportsPage() {
  const { data: list } = useGetReportListQuery()
  const reports = list?.data ?? []
  const [key, setKey] = useState('')
  const [params, setParams] = useState({ status: 'in_stock', days: '90', from: '', to: '', vendor_id: '', serial: '' })
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [run, { data, isFetching }] = useLazyGetReportQuery()
  const { data: vendors } = useGetVendorOptionsQuery(undefined, { skip: key !== 'vendor_repairs' })

  const current = key || reports[0]?.key
  const filters = FILTERS[current] ?? []
  const query = () => Object.fromEntries(filters.map((f) => [f, params[f]]).filter(([, v]) => v !== ''))
  const set = (f) => (e) => setParams((p) => ({ ...p, [f]: e.target.value }))

  const show = async () => {
    setError('')
    if (current === 'unit_history' && !params.serial.trim()) return setError('Enter the serial number.')
    try {
      await run({ key: current, ...query() }).unwrap()
    } catch (err) {
      setError(err?.data?.errors ? Object.values(err.data.errors)[0][0] : (err?.data?.message ?? 'Could not run the report.'))
    }
  }

  const exportExcel = async () => {
    setExporting(true)
    try {
      const qs = new URLSearchParams(query()).toString()
      await downloadFile(`/reports/${current}/export${qs ? `?${qs}` : ''}`, `${current}-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch {
      toast.error('Could not export. Check the filters.')
    } finally {
      setExporting(false)
    }
  }

  // Show the report only when it has really arrived and belongs to the chosen report.
  // (On the first render both current and data are undefined: undefined === undefined is true, which used to crash.)
  const report = current && data?.data && data.data.key === current ? data.data : null
  const meta = data?.meta ?? { total: report?.rows?.length ?? 0, shown: report?.rows?.length ?? 0 }

  return (
    <div>
      <h1 className="page-title mb-4">Reports</h1>

      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label mb-1.5 block">Report</label>
          <SearchSelect value={current ?? ''} onChange={(e) => (setKey(e.target.value), setError(''))} className="input w-auto">
            {reports.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
          </SearchSelect>
        </div>
        {filters.includes('status') && (
          <div>
            <label className="label mb-1.5 block">Status</label>
            <SearchSelect value={params.status} onChange={set('status')} className="input w-auto">
              {STATUS_OPTIONS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
            </SearchSelect>
          </div>
        )}
        {filters.includes('days') && (
          <div>
            <label className="label mb-1.5 block">Expiring within</label>
            <SearchSelect value={params.days} onChange={set('days')} className="input w-auto">
              {[30, 60, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
            </SearchSelect>
          </div>
        )}
        {filters.includes('from') && (
          <div>
            <label className="label mb-1.5 block">From</label>
            <input type="date" value={params.from} onChange={set('from')} className="input w-auto" />
          </div>
        )}
        {filters.includes('to') && (
          <div>
            <label className="label mb-1.5 block">To</label>
            <input type="date" value={params.to} onChange={set('to')} className="input w-auto" />
          </div>
        )}
        {filters.includes('vendor_id') && (
          <div>
            <label className="label mb-1.5 block">Vendor</label>
            <SearchSelect value={params.vendor_id} onChange={set('vendor_id')} className="input w-auto">
              <option value="">All</option>
              {(vendors?.data ?? []).map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
            </SearchSelect>
          </div>
        )}
        {filters.includes('serial') && (
          <div>
            <label className="label mb-1.5 block">Serial (ours or manufacturer)</label>
            <input value={params.serial} maxLength={100} onChange={set('serial')} className="input w-64" />
          </div>
        )}
        <button onClick={show} disabled={!current || isFetching} className="btn btn-primary"><Play size={16} /> {isFetching ? 'Running...' : 'Show'}</button>
        <button onClick={exportExcel} disabled={!current || exporting} className="btn btn-secondary"><FileSpreadsheet size={16} /> {exporting ? 'Exporting...' : 'Excel'}</button>
      </div>
      {filters.includes('from') && <p className="-mt-2 mb-3 text-xs text-slate-500">Empty dates = this financial year (from 1 April) till today.</p>}
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {report && (
        <div className="card">
          <div className="flex items-center justify-between border-b px-4 py-3 text-sm">
            <span className="font-semibold">{report.title}</span>
            <span className="text-slate-500">
              {meta.total} row{meta.total === 1 ? '' : 's'}{meta.total > meta.shown ? ` (first ${meta.shown} shown; Excel has all)` : ''}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>{report.columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2">{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {report.rows.length === 0 && <tr><td colSpan={report.columns.length} className="px-3 py-8 text-center text-slate-500">No rows.</td></tr>}
                {report.rows.map((r, i) => (
                  <tr key={i} className="border-t">
                    {report.columns.map((c) => <td key={c.key} className="px-3 py-2 text-sm">{r[c.key] ?? ''}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

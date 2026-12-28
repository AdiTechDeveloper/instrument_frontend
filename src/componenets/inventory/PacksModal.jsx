import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Printer } from 'lucide-react'

import { useGetProductPacksQuery } from '../../../features/inventory/inventoryApi'
import useDebounce from '../../hooks/useDebounce'
import { openFile } from '../../lib/download'
import Modal from '../ui/Modal'
import Pagination from '../ui/Pagination'

const STATUSES = [
  { key: '', label: 'All' },
  { key: 'in_stock', label: 'In stock' },
  { key: 'out', label: 'Out (lent)' },
  { key: 'sold', label: 'Sold' },
  { key: 'missing', label: 'Missing' },
]

const BADGE = {
  in_stock: 'bg-emerald-50 text-emerald-700',
  out: 'bg-amber-50 text-amber-700',
  sold: 'badge-gray',
  missing: 'bg-red-50 text-red-700',
}

/** The packs of one accessory: each has its own code and QR label. Where each one is, and its labels to print. */
export default function PacksModal({ stock, onClose }) {
  const product = stock.product
  const [status, setStatus] = useState('in_stock')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [printing, setPrinting] = useState(null)
  const term = useDebounce(search.trim(), 300)

  const q = useGetProductPacksQuery({ productId: product.id, status: status || undefined, search: term || undefined, page, per_page: 25 })
  const packs = q.data?.data ?? []

  const print = async (key, url) => {
    setPrinting(key)
    try {
      await openFile(url)
    } catch {
      // the interceptor has already shown the toast
    } finally {
      setPrinting(null)
    }
  }

  return (
    <Modal title={`Packs · ${product.name}`} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">
            {product.pack_size ? `Pack of ${product.pack_size}. ` : ''}Each pack has its own code and QR label. {stock.qty_on_hand} in stock.
          </p>
          <button
            onClick={() => print('all', `/products/${product.id}/pack-labels`)}
            disabled={printing !== null || stock.qty_on_hand < 1}
            className="btn btn-primary btn-sm"
          >
            <Printer size={14} /> {printing === 'all' ? 'Preparing...' : `Print labels of packs in stock (${stock.qty_on_hand})`}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {STATUSES.map((s) => (
            <button
              key={s.key}
              onClick={() => (setStatus(s.key), setPage(1))}
              className={`btn btn-sm ${status === s.key ? 'btn-primary' : 'btn-secondary'}`}
            >
              {s.label}
            </button>
          ))}
          <input
            value={search}
            maxLength={40}
            onChange={(e) => (setSearch(e.target.value), setPage(1))}
            placeholder="Search code"
            className="input ml-auto max-w-48"
            aria-label="Search pack code"
          />
        </div>

        <div className="overflow-x-auto">
          <table className={`data-table ${q.isFetching ? 'opacity-60' : ''}`}>
            <thead>
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Where</th>
                <th className="px-3 py-2 text-right">Label</th>
              </tr>
            </thead>
            <tbody>
              {q.isLoading && <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">Loading...</td></tr>}
              {q.isError && <tr><td colSpan={4} className="px-3 py-6 text-center text-red-600">Could not load the packs.</td></tr>}
              {!q.isLoading && !q.isError && packs.length === 0 && (
                <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">No packs here.</td></tr>
              )}
              {packs.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="px-3 py-2 font-mono">{p.code}</td>
                  <td className="px-3 py-2"><span className={`badge ${BADGE[p.status] ?? 'badge-gray'}`}>{p.status_label}</span></td>
                  <td className="px-3 py-2 text-slate-600">
                    {p.movement ? (
                      <Link to={`/movements/${p.movement.id}`} className="link-action">
                        {p.movement.label} #{p.movement.id}{p.movement.hospital ? ` · ${p.movement.hospital}` : ''}
                      </Link>
                    ) : p.status === 'in_stock' ? 'Office' : '-'}
                    {p.purchase && <div className="text-xs text-slate-500">Purchase {p.purchase.invoice_no}</div>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      onClick={() => print(p.id, `/products/${product.id}/pack-labels?codes[]=${encodeURIComponent(p.code)}`)}
                      disabled={printing !== null}
                      className="link-action"
                    >
                      {printing === p.id ? '...' : 'Print'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination meta={q.data?.meta} onPageChange={setPage} />
      </div>
    </Modal>
  )
}

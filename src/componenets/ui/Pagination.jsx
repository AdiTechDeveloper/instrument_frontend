export default function Pagination({ meta, onPageChange }) {
  if (!meta || meta.total === 0) return null

  const { current_page, last_page, from, to, total } = meta
  const btn = 'rounded border px-3 py-1 disabled:opacity-40'

  return (
    <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
      <p className="text-gray-600">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        <button className={btn} disabled={current_page <= 1} onClick={() => onPageChange(current_page - 1)}>
          Previous
        </button>
        <span>
          Page {current_page} of {last_page}
        </span>
        <button className={btn} disabled={current_page >= last_page} onClick={() => onPageChange(current_page + 1)}>
          Next
        </button>
      </div>
    </div>
  )
}
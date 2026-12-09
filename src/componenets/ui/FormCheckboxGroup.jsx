import { useMemo, useState } from 'react'

export default function FormCheckboxGroup({
  label,
  options,
  value = [],
  onChange,
  error,
  emptyText = 'No options available',
}) {
  const [query, setQuery] = useState('')

  const selected = useMemo(() => new Set(value.map(Number)), [value])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  }, [options, query])

  const toggle = (id) => {
    const n = Number(id)
    onChange(selected.has(n) ? value.filter((v) => Number(v) !== n) : [...value, n])
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-sm font-medium">{label}</label>
        <span className="text-xs text-gray-500">
          {selected.size} selected
          {selected.size > 0 && (
            <button type="button" onClick={() => onChange([])} className="ml-2 text-blue-600">
              Clear
            </button>
          )}
        </span>
      </div>

      <div className={`rounded border ${error ? 'border-red-500' : ''}`}>
        {options.length > 6 && (
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
            placeholder="Search..."
            className="w-full border-b px-3 py-2 text-sm outline-none"
          />
        )}

        <div className="max-h-48 overflow-y-auto p-2">
          {options.length === 0 && <p className="p-2 text-sm text-gray-500">{emptyText}</p>}
          {options.length > 0 && visible.length === 0 && (
            <p className="p-2 text-sm text-gray-500">No match found</p>
          )}

          {visible.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={selected.has(Number(o.value))}
                onChange={() => toggle(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      </div>

      {error && <p className="mt-1 text-xs text-red-600">{error.message}</p>}
    </div>
  )
}
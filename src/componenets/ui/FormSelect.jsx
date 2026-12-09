export default function FormSelect({ label, error, registration, options, ...rest }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <select
        className={`w-full rounded border bg-white px-3 py-2 ${error ? 'border-red-500' : ''}`}
        {...registration}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error.message}</p>}
    </div>
  )
}
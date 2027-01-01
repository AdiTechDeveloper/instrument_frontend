import SearchSelect from './SearchSelect'

export default function FormSelect({ label, error, registration, options, ...rest }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <SearchSelect
        className={`input ${error ? 'input-error' : ''}`}
        aria-invalid={error ? true : undefined}
        {...registration}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </SearchSelect>
      {error && <p className="mt-1 text-xs text-red-600">{error.message}</p>}
    </div>
  )
}
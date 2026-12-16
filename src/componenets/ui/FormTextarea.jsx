import { useState } from 'react'

export default function FormTextarea({ label, error, registration, maxLength, rows = 3, ...rest }) {
  const [count, setCount] = useState(0)

  const handleChange = (e) => {
    setCount(e.target.value.length)
    registration.onChange(e)
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-sm font-medium">{label}</label>
        {maxLength && (
          <span className={`text-xs ${count >= maxLength ? 'text-amber-600' : 'text-gray-400'}`}>
            {count}/{maxLength}
          </span>
        )}
      </div>

      <textarea
        rows={rows}
        maxLength={maxLength}
        className={`input ${error ? 'input-error' : ''}`}
        aria-invalid={error ? true : undefined}
        {...registration}
        onChange={handleChange}
        ref={(el) => {
          registration.ref(el)
          // When editing, the form is already filled, so the counter is right from the start
          if (el && count === 0 && el.value.length > 0) setCount(el.value.length)
        }}
        {...rest}
      />

      {error && <p className="mt-1 text-xs text-red-600">{error.message}</p>}
    </div>
  )
}
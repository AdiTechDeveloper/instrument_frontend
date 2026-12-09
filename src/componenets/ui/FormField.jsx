import { useRef, useState } from 'react'
import { filters } from '../../lib/inputFilters'

export default function FormField({
  label,
  error,
  registration,
  type = 'text',
  filter,       // 'digits' | 'letters' | 'phone' ...
  maxLength,    // limit par typing ruk jayegi
  ...rest
}) {
  const [hint, setHint] = useState('')
  const [count, setCount] = useState(0)
  const [focused, setFocused] = useState(false)
  const timer = useRef(null)

 const cfg = typeof filter === 'string' ? filters[filter] : filter ?? null

  // Message 2.5 second dikhao, phir hata do
  const flash = (msg) => {
    setHint(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setHint(''), 2500)
  }

  const handleChange = (e) => {
    const el = e.target
    const raw = el.value
    const clean = cfg ? cfg.fn(raw) : raw

    if (clean !== raw) {
      // Galat character hata do, cursor wahi rakho
      const caret = (el.selectionStart ?? raw.length) - (raw.length - clean.length)
      el.value = clean
      try {
        el.setSelectionRange(caret, caret)
      } catch {
        /* email jaise types mein cursor set nahi hota */
      }
      flash(cfg.message)
    } else if (maxLength && clean.length >= maxLength) {
      flash(`Maximum ${maxLength} characters allowed`)
    }

    setCount(clean.length)
    registration.onChange(e) // react-hook-form ko saaf value do
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-sm font-medium">{label}</label>
        {maxLength && focused && (
          <span className={`text-xs ${count >= maxLength ? 'text-amber-600' : 'text-gray-400'}`}>
            {count}/{maxLength}
          </span>
        )}
      </div>

      <input
        type={type}
        maxLength={maxLength}
        inputMode={cfg?.inputMode}
        className={`w-full rounded border px-3 py-2 ${error ? 'border-red-500' : ''}`}
        {...registration}
        onChange={handleChange}
        onFocus={(e) => {
          setFocused(true)
          setCount(e.target.value.length)
        }}
        onBlur={(e) => {
          setFocused(false)
          registration.onBlur(e)
        }}
        {...rest}
      />

      {error ? (
        <p className="mt-1 text-xs text-red-600">{error.message}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-amber-600">{hint}</p>
      )}
    </div>
  )
}
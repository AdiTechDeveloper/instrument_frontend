import { useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { filters } from '../../lib/inputFilters'

export default function FormField({
  label,
  error,
  registration,
  type = 'text',
  filter,
  maxLength,
  ...rest
}) {
  const [hint, setHint] = useState('')
  const [count, setCount] = useState(0)
  const [focused, setFocused] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const timer = useRef(null)

  const cfg = typeof filter === 'string' ? filters[filter] : (filter ?? null)
  // Filters such as phone cut their own length (so pasting "+91 98765 43210" works), hence no maxLength on the input
  const limit = cfg?.max ?? maxLength
  const isPassword = type === 'password'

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
      const caret = (el.selectionStart ?? raw.length) - (raw.length - clean.length)
      el.value = clean
      try {
        el.setSelectionRange(caret, caret)
      } catch {
        /* some input types do not support setting the cursor */
      }
      flash(cfg.message)
    } else if (limit && clean.length >= limit) {
      flash(`Maximum ${limit} characters allowed`)
    }

    setCount(clean.length)
    registration.onChange(e)
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="label">{label}</label>
        {limit && focused && (
          <span className={`text-xs ${count >= limit ? 'text-amber-600' : 'text-slate-400'}`}>
            {count}/{limit}
          </span>
        )}
      </div>

      <div className="relative">
        <input
          type={isPassword && showPassword ? 'text' : type}
          maxLength={cfg?.max ? undefined : maxLength}
          inputMode={cfg?.inputMode}
          className={`input ${isPassword ? 'pr-10' : ''} ${error ? 'input-error' : ''}`}
          aria-invalid={error ? true : undefined}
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

        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>

      {error ? (
        <p className="mt-1 text-xs text-red-600">{error.message}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-amber-600">{hint}</p>
      )}
    </div>
  )
}
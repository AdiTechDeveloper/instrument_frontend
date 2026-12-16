import { useEffect } from 'react'

/**
 * When errors appear, moves the cursor to the first invalid field (and scrolls it into view).
 * For forms that do not use react-hook-form (sale, demo, emergency...); their errors are a state object.
 * An invalid field has the `input-error` class (or aria-invalid); that is what it looks for.
 * `errors` may be an object ({ field: msg }) or a single message (string); both work.
 */
export default function useFocusFirstError(errors, container) {
  useEffect(() => {
    if (!errors || (typeof errors === 'object' && Object.keys(errors).length === 0)) return
    const id = requestAnimationFrame(() => focusFirstError(container?.current ?? document))
    return () => cancelAnimationFrame(id)
  }, [errors, container])
}

export function focusFirstError(root = document) {
  const el = root.querySelector('.input-error, [aria-invalid="true"]')
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.focus({ preventScroll: true })
}

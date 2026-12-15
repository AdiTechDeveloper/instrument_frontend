import { useEffect } from 'react'

/**
 * Form mein error aate hi pehli galat field par cursor le jaata hai (aur scroll karke dikhata hai).
 * Un forms ke liye jo react-hook-form use nahi karte (sale, demo, emergency...); unke errors state object dete hain.
 * Galat field ko `input-error` class (ya aria-invalid) milti hai, wahi dhoondhte hain.
 * `errors` object ho sakta hai ({ field: msg }) ya ek akela message (string), dono chalte hain.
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

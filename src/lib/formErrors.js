// Laravel ke 422 errors ko react-hook-form ke fields mein daalta hai.
// payload = { message, errors: { email: ['...'] } }
export function applyServerErrors(payload, setError) {
  const fieldErrors = payload?.errors
  if (!fieldErrors) return false

  Object.entries(fieldErrors).forEach(([field, messages]) => {
    setError(field, { type: 'server', message: messages[0] })
  })
  return true
}
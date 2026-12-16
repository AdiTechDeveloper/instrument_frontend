// Puts Laravel 422 errors into react-hook-form fields and moves the cursor to the first invalid field.
// payload = { message, errors: { email: ['...'] } }
export function applyServerErrors(payload, setError) {
  const fieldErrors = payload?.errors
  if (!fieldErrors) return false

  Object.entries(fieldErrors).forEach(([field, messages], i) => {
    setError(field, { type: 'server', message: messages[0] }, { shouldFocus: i === 0 })
  })
  return true
}

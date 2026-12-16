export function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    'Something went wrong'
  )
}

// For 422 field errors: { email: 'msg', password: 'msg' }
export function getFieldErrors(error) {
  const errors = error?.response?.data?.errors
  if (!errors) return {}
  return Object.fromEntries(
    Object.entries(errors).map(([field, msgs]) => [field, msgs[0]])
  )
}
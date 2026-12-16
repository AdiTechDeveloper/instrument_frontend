import axios from 'axios'
import toast from 'react-hot-toast'

const config = {
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
}

export const api = axios.create({ baseURL: '/api/v1', ...config })

export const csrf = () => axios.get('/sanctum/csrf-cookie', config)

// main.jsx decides what to do on a 401 (avoids a circular import)
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn
}

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const { response, config } = error

    // Requests that handle their own errors (login, fetchMe, logout)
    if (config?.skipGlobalError) return Promise.reject(error)

    // The id stops the same toast from stacking again and again
    if (!response) {
      toast.error('Network error. Please check your connection.', { id: 'network' })
    } else {
      const { status, data } = response

      if (status === 401) {
        onUnauthorized()
        toast.error('Your session has expired. Please sign in again.', { id: 'session' })
      } else if (status === 403) {
        toast.error(data?.message || "You don't have permission to do this.", { id: 'forbidden' })
      } else if (status === 419) {
        toast.error('Session timed out. Please refresh the page.', { id: 'csrf' })
      } else if (status === 429) {
        toast.error(data?.message || 'Too many requests. Please wait a moment.', { id: 'throttle' })
      } else if (status >= 500) {
        toast.error('Server error. Please try again later.', { id: 'server' })
      } else if (status !== 422) {
        // Other errors such as 404. A form shows 422 under its fields itself.
        toast.error(data?.message || 'Something went wrong.', { id: 'generic' })
      }
    }

    return Promise.reject(error)
  }
)
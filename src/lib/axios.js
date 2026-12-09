import axios from 'axios'
import toast from 'react-hot-toast'

const config = {
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
}

export const api = axios.create({ baseURL: '/api/v1', ...config })

export const csrf = () => axios.get('/sanctum/csrf-cookie', config)

// 401 aane par kya karna hai, ye main.jsx batayega (circular import se bachne ke liye)
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn
}

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const { response, config } = error

    // Jo request khud error sambhalti hai (login, fetchMe, logout)
    if (config?.skipGlobalError) return Promise.reject(error)

    // id dene se same toast baar-baar stack nahi hota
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
        // 404 jaise baaki errors. 422 form khud field ke neeche dikhata hai.
        toast.error(data?.message || 'Something went wrong.', { id: 'generic' })
      }
    }

    return Promise.reject(error)
  }
)
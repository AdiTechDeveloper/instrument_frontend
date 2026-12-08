import axios from 'axios'

const config = {
  withCredentials: true,   // cookies bhejne/lene ke liye
  withXSRFToken: true,     // XSRF-TOKEN cookie ko X-XSRF-TOKEN header bana ke bhejta hai
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
}

export const api = axios.create({ baseURL: `/api/v1`, ...config })

// Login se pehle ek baar call hoga
export const csrf = () => axios.get(`/sanctum/csrf-cookie`, config)

// 419 = CSRF token expire/missing. Ek baar cookie dobara le ke request retry karo.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { response, config: original } = error
    if (response?.status === 419 && !original._retry) {
      original._retry = true
      await csrf()
      return api(original)
    }
    return Promise.reject(error)
  }
)
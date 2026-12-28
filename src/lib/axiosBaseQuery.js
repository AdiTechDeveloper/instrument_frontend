import { api } from "./axios"


// Tells RTK Query to send requests with axios. skipGlobalError: the caller shows the error itself (no toast).
export const axiosBaseQuery =
  () =>
  async ({ url, method = 'get', data, params, skipGlobalError }) => {
    try {
      const res = await api({ url, method, data, params, skipGlobalError })
      return { data: res.data }
    } catch (err) {
      return { error: { status: err.response?.status, data: err.response?.data } }
    }
  }
import { api } from "./axios"


// RTK Query ko batata hai ki request axios se bhejni hai
export const axiosBaseQuery =
  () =>
  async ({ url, method = 'get', data, params }) => {
    try {
      const res = await api({ url, method, data, params })
      return { data: res.data }
    } catch (err) {
      return { error: { status: err.response?.status, data: err.response?.data } }
    }
  }
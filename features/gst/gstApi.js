import { baseApi } from '../api/baseApi'

export const gstApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Static list hai, isliye ek din tak cache rakhte hain
    getGstStates: build.query({
      query: () => ({ url: '/gst-states' }),
      keepUnusedDataFor: 86400,
    }),
  }),
})

export const { useGetGstStatesQuery } = gstApi
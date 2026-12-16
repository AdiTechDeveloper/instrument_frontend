import { baseApi } from '../api/baseApi'

export const gstApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // A static list, so cache it for a day
    getGstStates: build.query({
      query: () => ({ url: '/gst-states' }),
      keepUnusedDataFor: 86400,
    }),
    // Countries for the manufacturer form (India first). From the backend, so validation and the list share one source.
    getCountries: build.query({
      query: () => ({ url: '/countries' }),
      keepUnusedDataFor: 86400,
    }),
  }),
})

export const { useGetGstStatesQuery, useGetCountriesQuery } = gstApi
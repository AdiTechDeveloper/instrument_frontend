import { baseApi } from '../api/baseApi'

// Topbar search: { data: { units, invoices, purchases, hospitals, doctors, products } }, max 6 per kind,
// only the kinds the user may see.
export const searchApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    globalSearch: build.query({
      query: (q) => ({ url: '/search', params: { q } }),
      keepUnusedDataFor: 30,
    }),
  }),
})

export const { useGlobalSearchQuery } = searchApi

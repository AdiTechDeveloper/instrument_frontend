import { baseApi } from '../api/baseApi'

// M10: dashboard numbers and reports (screen preview; Excel via downloadFile on /reports/{key}/export)
export const reportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDashboard: build.query({
      // months = 3 / 6 / 12: trend charts ka period
      query: (months = 6) => ({ url: '/dashboard', params: { months } }),
      providesTags: ['Dashboard'],
    }),
    getReportList: build.query({
      query: () => ({ url: '/reports' }),
    }),
    // params: from, to, days, status, product_id, vendor_id, serial (per report)
    getReport: build.query({
      query: ({ key, ...params }) => ({ url: `/reports/${key}`, params }),
      keepUnusedDataFor: 0,
    }),
  }),
})

export const { useGetDashboardQuery, useGetReportListQuery, useLazyGetReportQuery } = reportsApi

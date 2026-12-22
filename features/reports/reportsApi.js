import { baseApi } from '../api/baseApi'

// M10: dashboard numbers and reports (screen preview; Excel via downloadFile on /reports/{key}/export)
export const reportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDashboard: build.query({
      // { from, to } (YYYY-MM-DD): numbers for this period; by day up to 62 days, else by month
      query: (period) => ({ url: '/dashboard', params: period }),
      providesTags: ['Dashboard'],
    }),
    // Every machine out right now (demo / standby / emergency / at a vendor), overdue first
    getDashboardOut: build.query({
      query: () => ({ url: '/dashboard/out' }),
      providesTags: ['Dashboard'],
      keepUnusedDataFor: 30,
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

export const { useGetDashboardQuery, useGetDashboardOutQuery, useGetReportListQuery, useLazyGetReportQuery } = reportsApi

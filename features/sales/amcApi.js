import { baseApi } from '../api/baseApi'

// AMC tracking: service visits of each AMC (done, left). Saving a visit also changes the unit's warranty box.
const AFTER_VISIT = [{ type: 'Amc', id: 'LIST' }, 'Amc', 'Unit', 'Sale', 'Dashboard']

export const amcApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // params: { page, per_page, search, state: active|upcoming|expired|visits_left|visits_overdue }
    // Response: { data, meta, summary: { contracts: {...}, visits: { planned, done, left, overdue } } }
    getAmcs: build.query({
      query: (params) => ({ url: '/amc', params }),
      providesTags: [{ type: 'Amc', id: 'LIST' }],
    }),
    getAmc: build.query({
      query: (id) => ({ url: `/amc/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Amc', id }],
    }),
    recordAmcVisit: build.mutation({
      query: ({ id, ...body }) => ({ url: `/amc/${id}/visits`, method: 'post', data: body }),
      invalidatesTags: AFTER_VISIT,
    }),
    // The office's own visit dates (one date per visit, inside the AMC)
    updateAmcSchedule: build.mutation({
      query: ({ id, visit_dates }) => ({ url: `/amc/${id}/schedule`, method: 'put', data: { visit_dates } }),
      invalidatesTags: AFTER_VISIT,
    }),
    // Renew the warranty and / or AMC: { warranty_months, amc_months, amc_services, amc_visit_dates?, note }
    renewWarranty: build.mutation({
      query: ({ id, ...body }) => ({ url: `/warranties/${id}/renew`, method: 'post', data: body }),
      invalidatesTags: AFTER_VISIT,
    }),
    deleteAmcVisit: build.mutation({
      query: (visitId) => ({ url: `/amc-visits/${visitId}`, method: 'delete' }),
      invalidatesTags: AFTER_VISIT,
    }),
  }),
})

export const {
  useGetAmcsQuery,
  useGetAmcQuery,
  useRecordAmcVisitMutation,
  useDeleteAmcVisitMutation,
  useUpdateAmcScheduleMutation,
  useRenewWarrantyMutation,
} = amcApi

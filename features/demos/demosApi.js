import { baseApi } from '../api/baseApi'

// M7: demos. Banane / convert / cancel se units, stock, sales aur movement sab badalte hain.
const DEMOS = { type: 'Demo', id: 'LIST' }
const AFTER_CHANGE = [
  DEMOS,
  'Demo',
  { type: 'Unit', id: 'LIST' },
  'Unit',
  { type: 'Movement', id: 'ANY' },
  { type: 'Dispatch', id: 'LIST' },
  { type: 'Sale', id: 'LIST' },
]

export const demosApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDemos: build.query({
      // params: { page, per_page, search, state: active|ending_soon|overdue|closed|cancelled, hospital_id }
      query: (params) => ({ url: '/demos', params }),
      providesTags: [DEMOS],
    }),
    getDemo: build.query({
      query: (id) => ({ url: `/demos/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Demo', id }],
    }),
    // Settings se: duration_days, reminder_days_before, overdue_repeat_days, ending_soon_days, duration_presets
    getDemoDefaults: build.query({
      query: () => ({ url: '/demos/defaults' }),
      providesTags: ['Setting'],
    }),
    createDemo: build.mutation({
      query: (body) => ({ url: '/demos', method: 'post', data: body }),
      invalidatesTags: AFTER_CHANGE,
    }),
    // Response: nayi sale (SaleResource)
    convertDemo: build.mutation({
      query: ({ id, ...body }) => ({ url: `/demos/${id}/convert`, method: 'post', data: body }),
      invalidatesTags: AFTER_CHANGE,
    }),
    cancelDemo: build.mutation({
      query: ({ id, reason }) => ({ url: `/demos/${id}/cancel`, method: 'post', data: { reason } }),
      invalidatesTags: AFTER_CHANGE,
    }),
  }),
})

export const {
  useGetDemosQuery,
  useGetDemoQuery,
  useGetDemoDefaultsQuery,
  useCreateDemoMutation,
  useConvertDemoMutation,
  useCancelDemoMutation,
} = demosApi

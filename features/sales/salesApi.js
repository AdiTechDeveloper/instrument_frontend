import { baseApi } from '../api/baseApi'

// M6: sales (each with a delivery challan) + tax invoices ("Make sale bill", when needed). Creating / cancelling a
// sale changes units, accessory stock and movements.
const SALES = { type: 'Sale', id: 'LIST' }
const AFTER_CHANGE = [
  SALES,
  'Sale',
  { type: 'Unit', id: 'LIST' },
  'Unit',
  { type: 'BatchStock', id: 'LIST' },
  { type: 'Movement', id: 'ANY' },
  { type: 'Dispatch', id: 'LIST' },
]

export const salesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getSales: build.query({
      // params: { page, per_page, search, status: open|closed|cancelled, hospital_id, from, to }
      query: (params) => ({ url: '/sales', params }),
      providesTags: [SALES],
    }),
    getSale: build.query({
      query: (id) => ({ url: `/sales/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Sale', id }],
    }),
    // Defaults for the sale forms (new sale, convert, standby keep): warranty_reminder_lead_days from Settings.
    getSalesDefaults: build.query({
      query: () => ({ url: '/sales/defaults' }),
      providesTags: ['Setting'],
    }),
    createSale: build.mutation({
      query: (body) => ({ url: '/sales', method: 'post', data: body }),
      invalidatesTags: AFTER_CHANGE,
    }),
    // "Make sale bill": { invoice_date, items: [{ id, unit_price }], phones, less_amount? (buyback) }. A price left
    // empty only saves the others; once every line has one the tax invoice is made and sent to the ticked numbers.
    makeSaleBill: build.mutation({
      query: ({ id, ...body }) => ({ url: `/sales/${id}/bill`, method: 'post', data: body }),
      invalidatesTags: AFTER_CHANGE,
    }),
    cancelSale: build.mutation({
      query: ({ id, reason }) => ({ url: `/sales/${id}/cancel`, method: 'post', data: { reason } }),
      invalidatesTags: AFTER_CHANGE,
    }),
  }),
})

export const { useGetSalesQuery, useGetSaleQuery, useGetSalesDefaultsQuery, useCreateSaleMutation, useMakeSaleBillMutation, useCancelSaleMutation } = salesApi

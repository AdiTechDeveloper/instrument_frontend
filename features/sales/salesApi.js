import { baseApi } from '../api/baseApi'

// M6: sales + tax invoice. Sale banne / cancel hone par units, accessories stock aur movement sab badalte hain.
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
    createSale: build.mutation({
      query: (body) => ({ url: '/sales', method: 'post', data: body }),
      invalidatesTags: AFTER_CHANGE,
    }),
    cancelSale: build.mutation({
      query: ({ id, reason }) => ({ url: `/sales/${id}/cancel`, method: 'post', data: { reason } }),
      invalidatesTags: AFTER_CHANGE,
    }),
  }),
})

export const { useGetSalesQuery, useGetSaleQuery, useCreateSaleMutation, useCancelSaleMutation } = salesApi

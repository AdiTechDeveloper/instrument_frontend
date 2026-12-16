import { baseApi } from '../api/baseApi'

const LIST = { type: 'Vendor', id: 'LIST' }

export const vendorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getVendors: build.query({
      // params: { page, per_page, sort, direction, search, is_active }
      // Without vendors.view_identity the response has only alias_name
      query: (params) => ({ url: '/vendors', params }),
      providesTags: (result) => [
        ...(result?.data ?? []).map(({ id }) => ({ type: 'Vendor', id })),
        LIST,
      ],
    }),

    // Dropdown: the label is always the alias (used in the repair-out form)
    getVendorOptions: build.query({
      query: () => ({ url: '/vendors/options' }),
      providesTags: [LIST],
    }),

    createVendor: build.mutation({
      query: (body) => ({ url: '/vendors', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateVendor: build.mutation({
      query: ({ id, ...body }) => ({ url: `/vendors/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Vendor', id }, LIST],
    }),

    deleteVendor: build.mutation({
      query: (id) => ({ url: `/vendors/${id}`, method: 'delete' }),
      invalidatesTags: [LIST],
    }),
  }),
})

export const {
  useGetVendorsQuery,
  useGetVendorOptionsQuery,
  useCreateVendorMutation,
  useUpdateVendorMutation,
  useDeleteVendorMutation,
} = vendorsApi

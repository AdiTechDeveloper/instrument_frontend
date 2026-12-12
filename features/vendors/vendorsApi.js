import { baseApi } from '../api/baseApi'

const LIST = { type: 'Vendor', id: 'LIST' }

export const vendorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getVendors: build.query({
      // params: { page, per_page, sort, direction, search, is_active }
      // vendors.view_identity na ho to response mein sirf alias_name aata hai
      query: (params) => ({ url: '/vendors', params }),
      providesTags: (result) => [
        ...(result?.data ?? []).map(({ id }) => ({ type: 'Vendor', id })),
        LIST,
      ],
    }),

    // Dropdown: label hamesha alias hota hai (repair-out form mein kaam aayega)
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

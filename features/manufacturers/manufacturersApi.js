import { baseApi } from "../api/baseApi"


const LIST = { type: 'Manufacturer', id: 'LIST' }

export const manufacturersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getManufacturers: build.query({
      // params: { page, per_page, sort, direction, search }
      query: (params) => ({ url: '/manufacturers', params }),
      providesTags: (result) =>
        result?.data
          ? [...result.data.map(({ id }) => ({ type: 'Manufacturer', id })), LIST]
          : [LIST],
    }),
    getManufacturerOptions: build.query({
      query: () => ({ url: '/manufacturers/options' }),
      providesTags: [LIST],
    }),
    createManufacturer: build.mutation({
      query: (body) => ({ url: '/manufacturers', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateManufacturer: build.mutation({
      query: ({ id, ...body }) => ({ url: `/manufacturers/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Manufacturer', id }, LIST],
    }),

    deleteManufacturer: build.mutation({
      query: (id) => ({ url: `/manufacturers/${id}`, method: 'delete' }),
      invalidatesTags: [LIST],
    }),
  }),
})

export const {
  useGetManufacturersQuery,
  useCreateManufacturerMutation,
  useUpdateManufacturerMutation,
  useDeleteManufacturerMutation,
  useGetManufacturerOptionsQuery,
} = manufacturersApi
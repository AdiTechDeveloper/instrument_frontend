import { baseApi } from '../api/baseApi'

const LIST = { type: 'Product', id: 'LIST' }

export const productsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProducts: build.query({
      // params: { page, per_page, sort, direction, search, manufacturer_id,
      //           category_id, subcategory_id, type, is_active }
      query: (params) => ({ url: '/products', params }),
      providesTags: (result) => [
        ...(result?.data ?? []).map(({ id }) => ({ type: 'Product', id })),
        LIST,
        // Refresh the list too when a manufacturer / category / subcategory is renamed
        { type: 'Manufacturer', id: 'LIST' },
        { type: 'Category', id: 'LIST' },
        { type: 'Subcategory', id: 'LIST' },
      ],
    }),

    createProduct: build.mutation({
      query: (body) => ({ url: '/products', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateProduct: build.mutation({
      query: ({ id, ...body }) => ({ url: `/products/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Product', id }, LIST],
    }),

    deleteProduct: build.mutation({
      query: (id) => ({ url: `/products/${id}`, method: 'delete' }),
      invalidatesTags: [LIST],
    }),
  }),
})

export const {
  useGetProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
} = productsApi
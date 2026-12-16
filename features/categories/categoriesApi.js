import { baseApi } from '../api/baseApi'

const LIST = { type: 'Category', id: 'LIST' }

export const categoriesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCategories: build.query({
      // params: { page, per_page, sort, direction, search }
      query: (params) => ({ url: '/categories', params }),
      providesTags: (result) =>
        result?.data
          ? [...result.data.map(({ id }) => ({ type: 'Category', id })), LIST]
          : [LIST],
    }),
    getCategoryOptions: build.query({
      query: () => ({ url: '/categories/options' }),
      // Refresh the dropdown after a category is created / edited / deleted
      providesTags: [LIST],
    }),
    createCategory: build.mutation({
      query: (body) => ({ url: '/categories', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateCategory: build.mutation({
      query: ({ id, ...body }) => ({ url: `/categories/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Category', id }, LIST],
    }),

    deleteCategory: build.mutation({
      query: (id) => ({ url: `/categories/${id}`, method: 'delete' }),
      invalidatesTags: [LIST],
    }),
  }),

})

export const {
  useGetCategoriesQuery,
  useGetCategoryOptionsQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
} = categoriesApi
import { baseApi } from '../api/baseApi'

const LIST = { type: 'Subcategory', id: 'LIST' }

export const subcategoriesApi = baseApi.injectEndpoints({
    endpoints: (build) => ({
        getSubcategories: build.query({
            // params: { page, per_page, sort, direction, search, category_id }
            query: (params) => ({ url: '/subcategories', params }),
            providesTags: (result) => [
                ...(result?.data ?? []).map(({ id }) => ({ type: 'Subcategory', id })),
                LIST,
                // Category ka naam badle to ye list bhi refresh ho (table mein category ka naam dikhta hai)
                { type: 'Category', id: 'LIST' },
            ],
        }),
        getSubcategoryOptions: build.query({
            // params: { category_id } (optional)
            query: (params) => ({ url: '/subcategories/options', params }),
            providesTags: [LIST],
        }),
        createSubcategory: build.mutation({
            query: (body) => ({ url: '/subcategories', method: 'post', data: body }),
            invalidatesTags: [LIST],
        }),

        updateSubcategory: build.mutation({
            query: ({ id, ...body }) => ({ url: `/subcategories/${id}`, method: 'put', data: body }),
            invalidatesTags: (result, error, { id }) => [{ type: 'Subcategory', id }, LIST],
        }),

        deleteSubcategory: build.mutation({
            query: (id) => ({ url: `/subcategories/${id}`, method: 'delete' }),
            invalidatesTags: [LIST],
        }),
    }),
})

export const {
    useGetSubcategoriesQuery,
    useCreateSubcategoryMutation,
    useUpdateSubcategoryMutation,
    useDeleteSubcategoryMutation,
    useGetSubcategoryOptionsQuery
} = subcategoriesApi
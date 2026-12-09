import { baseApi } from '../api/baseApi'

const LIST = { type: 'Hospital', id: 'LIST' }

export const hospitalsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getHospitals: build.query({
      // params: { page, per_page, sort, direction, search, state_code, is_active }
      query: (params) => ({ url: '/hospitals', params }),
      providesTags: (result) => [
        ...(result?.data ?? []).map(({ id }) => ({ type: 'Hospital', id })),
        LIST,
      ],
    }),

    // Doctors ke form mein kaam aayega
    getHospitalOptions: build.query({
      query: () => ({ url: '/hospitals/options' }),
      providesTags: [LIST],
    }),

    createHospital: build.mutation({
      query: (body) => ({ url: '/hospitals', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateHospital: build.mutation({
      query: ({ id, ...body }) => ({ url: `/hospitals/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Hospital', id }, LIST],
    }),

    deleteHospital: build.mutation({
      query: (id) => ({ url: `/hospitals/${id}`, method: 'delete' }),
      invalidatesTags: [LIST],
    }),
  }),
})

export const {
  useGetHospitalsQuery,
  useGetHospitalOptionsQuery,
  useCreateHospitalMutation,
  useUpdateHospitalMutation,
  useDeleteHospitalMutation,
} = hospitalsApi
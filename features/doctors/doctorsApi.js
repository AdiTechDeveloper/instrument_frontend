import { baseApi } from '../api/baseApi'

const LIST = { type: 'Doctor', id: 'LIST' }

export const doctorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDoctors: build.query({
      // params: { page, per_page, sort, direction, search, hospital_id, is_active }
      query: (params) => ({ url: '/doctors', params }),
      providesTags: (result) => [
        ...(result?.data ?? []).map(({ id }) => ({ type: 'Doctor', id })),
        LIST,
        // Refresh the doctor list too when a hospital is renamed or deleted
        { type: 'Hospital', id: 'LIST' },
      ],
    }),

    createDoctor: build.mutation({
      query: (body) => ({ url: '/doctors', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateDoctor: build.mutation({
      query: ({ id, ...body }) => ({ url: `/doctors/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Doctor', id }, LIST],
    }),

    deleteDoctor: build.mutation({
      query: (id) => ({ url: `/doctors/${id}`, method: 'delete' }),
      invalidatesTags: [LIST],
    }),
  }),
})

export const {
  useGetDoctorsQuery,
  useCreateDoctorMutation,
  useUpdateDoctorMutation,
  useDeleteDoctorMutation,
} = doctorsApi
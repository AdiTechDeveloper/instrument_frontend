import { baseApi } from '../api/baseApi'

const LIST = { type: 'User', id: 'LIST' }

export const usersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getUsers: build.query({
      // params: { page, per_page, sort, direction, search, role, is_active }
      query: (params) => ({ url: '/users', params }),
      providesTags: (result) => [
        ...(result?.data ?? []).map(({ id }) => ({ type: 'User', id })),
        LIST,
      ],
    }),

    // Roles and grouped permissions (for the form). Rarely changes, so cached for an hour.
    getAccessOptions: build.query({
      query: () => ({ url: '/access-options' }),
      keepUnusedDataFor: 3600,
    }),

    createUser: build.mutation({
      query: (body) => ({ url: '/users', method: 'post', data: body }),
      invalidatesTags: [LIST],
    }),

    updateUser: build.mutation({
      query: ({ id, ...body }) => ({ url: `/users/${id}`, method: 'put', data: body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'User', id }, LIST],
    }),

    // The confirm-email link again (new account not confirmed yet, or a changed email)
    sendUserVerificationLink: build.mutation({
      query: (id) => ({ url: `/users/${id}/verification-link`, method: 'post' }),
      invalidatesTags: (result, error, id) => [{ type: 'User', id }],
    }),
  }),
})

export const {
  useGetUsersQuery,
  useGetAccessOptionsQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useSendUserVerificationLinkMutation,
} = usersApi
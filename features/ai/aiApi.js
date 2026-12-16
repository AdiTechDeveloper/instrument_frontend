import { baseApi } from '../api/baseApi'

// AI assistant (Gemini, super admin only): chat list, one chat, ask a question (in a new or an existing chat).
export const aiApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAiStatus: build.query({
      query: () => ({ url: '/ai/status' }),
    }),
    getAiConversations: build.query({
      query: () => ({ url: '/ai/conversations' }),
      providesTags: [{ type: 'AiChat', id: 'LIST' }],
    }),
    getAiConversation: build.query({
      query: (id) => ({ url: `/ai/conversations/${id}` }),
      providesTags: (r, e, id) => [{ type: 'AiChat', id }],
    }),
    // body: { conversation_id?, message } -> the whole chat (with the answer)
    askAi: build.mutation({
      query: (body) => ({ url: '/ai/ask', method: 'POST', data: body }),
      invalidatesTags: [{ type: 'AiChat', id: 'LIST' }],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          dispatch(aiApi.util.upsertQueryData('getAiConversation', data.data.id, data))
        } catch {
          // the page shows the error
        }
      },
    }),
    renameAiConversation: build.mutation({
      query: ({ id, title }) => ({ url: `/ai/conversations/${id}`, method: 'PATCH', data: { title } }),
      invalidatesTags: (r, e, { id }) => [{ type: 'AiChat', id: 'LIST' }, { type: 'AiChat', id }],
    }),
    deleteAiConversation: build.mutation({
      query: (id) => ({ url: `/ai/conversations/${id}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'AiChat', id: 'LIST' }],
    }),
  }),
})

export const {
  useGetAiStatusQuery,
  useGetAiConversationsQuery,
  useGetAiConversationQuery,
  useAskAiMutation,
  useRenameAiConversationMutation,
  useDeleteAiConversationMutation,
} = aiApi

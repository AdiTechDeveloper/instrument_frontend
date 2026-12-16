import { baseApi } from '../api/baseApi'

// M9: message templates, message log, notification bell alerts. M10: dashboard.
export const messagesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getMessageTemplates: build.query({
      query: () => ({ url: '/message-templates' }),
      providesTags: [{ type: 'Setting', id: 'TEMPLATES' }],
    }),
    updateMessageTemplate: build.mutation({
      query: ({ id, ...body }) => ({ url: `/message-templates/${id}`, method: 'put', data: body }),
      invalidatesTags: [{ type: 'Setting', id: 'TEMPLATES' }],
    }),
    // params: { page, per_page, status, channel, template_key, search, from, to }
    getMessageLogs: build.query({
      query: (params) => ({ url: '/message-logs', params }),
      keepUnusedDataFor: 0,
    }),
    // Topbar bell. Again every minute (the component sets pollingInterval).
    getAlerts: build.query({
      query: () => ({ url: '/alerts' }),
      providesTags: ['Alert'],
    }),
  }),
})

export const { useGetMessageTemplatesQuery, useUpdateMessageTemplateMutation, useGetMessageLogsQuery, useGetAlertsQuery } = messagesApi

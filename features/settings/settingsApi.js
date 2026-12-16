import { baseApi } from '../api/baseApi'

export const settingsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Company settings: a single row, so no id in the URL
    getSettings: build.query({
      query: () => ({ url: '/settings' }),
      providesTags: ['Setting'],
    }),

    updateSettings: build.mutation({
      query: (body) => ({ url: '/settings', method: 'put', data: body }),
      invalidatesTags: ['Setting'],
    }),

    // in_house, rapido, porter, courier, other. A fixed list, so cached for a day.
    getDeliveryChannels: build.query({
      query: () => ({ url: '/delivery-channels' }),
      keepUnusedDataFor: 86400,
    }),
  }),
})

export const { useGetSettingsQuery, useUpdateSettingsMutation, useGetDeliveryChannelsQuery } = settingsApi

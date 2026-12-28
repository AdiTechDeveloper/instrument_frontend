import { baseApi } from '../api/baseApi'

// M5: dispatch (deliver / pickup), OTP, My jobs, movement page, scan, transfer, status reversal.
// Any action can change a unit's status, so the Unit, Repair and Movement tags refresh too.
const AFTER_ACTION = [
  { type: 'Dispatch', id: 'LIST' },
  { type: 'Movement', id: 'ANY' },
  { type: 'Unit', id: 'LIST' },
  'Unit',
  { type: 'Repair', id: 'LIST' },
  'Repair',
  { type: 'Sale', id: 'LIST' },
  'Sale',
  { type: 'Demo', id: 'LIST' },
  'Demo',
  { type: 'VendorRepair', id: 'LIST' },
  'VendorRepair',
  { type: 'Standby', id: 'LIST' },
  'Standby',
  { type: 'Emergency', id: 'LIST' },
  'Emergency',
  'Alert',
  'Dashboard',
]

export const dispatchApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDispatches: build.query({
      // params: { page, per_page, status (comma list), direction, channel, assigned_user_id, search }
      query: (params) => ({ url: '/dispatches', params }),
      providesTags: [{ type: 'Dispatch', id: 'LIST' }],
    }),
    getMyJobs: build.query({
      query: () => ({ url: '/my-jobs' }),
      providesTags: [{ type: 'Dispatch', id: 'LIST' }],
    }),
    getDispatchDefaults: build.query({
      // { movement_id } ya { unit_id } -> { otp_phone_1, otp_phone_2, hospital }
      query: (params) => ({ url: '/dispatches/defaults', params }),
      keepUnusedDataFor: 0,
    }),
    getMovement: build.query({
      query: (id) => ({ url: `/movements/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Movement', id }, { type: 'Movement', id: 'ANY' }],
    }),
    getActiveUserOptions: build.query({
      query: () => ({ url: '/users/options', params: { is_active: true } }),
      providesTags: [{ type: 'User', id: 'LIST' }],
    }),

    // body = FormData (with proof photos)
    createDispatch: build.mutation({
      query: (formData) => ({ url: '/dispatches', method: 'post', data: formData }),
      invalidatesTags: AFTER_ACTION,
    }),
    cancelDispatch: build.mutation({
      query: ({ id, ...body }) => ({ url: `/dispatches/${id}/cancel`, method: 'post', data: body }),
      invalidatesTags: AFTER_ACTION,
    }),
    uploadProofs: build.mutation({
      query: ({ id, formData }) => ({ url: `/dispatches/${id}/proofs`, method: 'post', data: formData }),
      invalidatesTags: AFTER_ACTION,
    }),
    // Booking proof (porter / courier / other) to the customer on WhatsApp: phones = 10-digit numbers
    sendDispatchProof: build.mutation({
      query: ({ id, phones }) => ({ url: `/dispatches/${id}/send-proof`, method: 'post', data: { phones } }),
      invalidatesTags: AFTER_ACTION,
    }),
    generateOtp: build.mutation({
      // phone (+ name, whose number it is): to send the OTP to another number (empty = the dispatch numbers)
      query: ({ id, phone, name }) => ({ url: `/dispatches/${id}/otp`, method: 'post', data: phone ? { phone, ...(name ? { name } : {}) } : {} }),
      invalidatesTags: AFTER_ACTION,
    }),
    verifyOtp: build.mutation({
      query: ({ id, code }) => ({ url: `/dispatches/${id}/verify`, method: 'post', data: { code } }),
      invalidatesTags: AFTER_ACTION,
    }),
    overrideDispatch: build.mutation({
      query: ({ id, reason }) => ({ url: `/dispatches/${id}/override`, method: 'post', data: { reason } }),
      invalidatesTags: AFTER_ACTION,
    }),
    collectDispatch: build.mutation({
      query: (id) => ({ url: `/dispatches/${id}/collect`, method: 'post' }),
      invalidatesTags: AFTER_ACTION,
    }),
    // Office: another machine came than the one ticked at the hospital (swap them before receiving)
    swapPickupUnit: build.mutation({
      query: ({ id, unit_id, came_unit_id }) => ({ url: `/dispatches/${id}/swap`, method: 'post', data: { unit_id, came_unit_id } }),
      invalidatesTags: AFTER_ACTION,
    }),
    // What a pending pickup takes, chosen at the hospital; only the scanned ones = the pickup is done.
    // collect: true = the chosen machines are ticked as in hand: collected now and the pickup is done.
    changePickupUnits: build.mutation({
      query: ({ id, unit_ids, collect }) => ({ url: `/dispatches/${id}/units`, method: 'post', data: { unit_ids, ...(collect ? { collect: true } : {}) } }),
      invalidatesTags: AFTER_ACTION,
    }),
    // Delivery to a vendor: no OTP, tick after handing over / confirming by phone
    markDeliveredDispatch: build.mutation({
      query: (id) => ({ url: `/dispatches/${id}/delivered`, method: 'post' }),
      invalidatesTags: AFTER_ACTION,
    }),
    receivedDispatch: build.mutation({
      query: (id) => ({ url: `/dispatches/${id}/received`, method: 'post' }),
      invalidatesTags: AFTER_ACTION,
    }),
    // Count lent accessories back: lines [{item_id, received, missing}]
    countAccessories: build.mutation({
      query: ({ id, ...body }) => ({ url: `/movements/${id}/accessories`, method: 'post', data: body }),
      invalidatesTags: [...AFTER_ACTION, 'Demo', 'Standby', 'Emergency', { type: 'Demo', id: 'LIST' }, { type: 'Standby', id: 'LIST' }, { type: 'Emergency', id: 'LIST' }],
    }),
    transferMovement: build.mutation({
      query: ({ id, ...body }) => ({ url: `/movements/${id}/transfer`, method: 'post', data: body }),
      invalidatesTags: AFTER_ACTION,
    }),

    // ---- Scan page
    scanLookup: build.query({
      query: (q) => ({ url: '/scan', params: { q } }),
      keepUnusedDataFor: 0,
    }),
    scanAction: build.mutation({
      // action: collect | returned | check ; body: { note, to }
      query: ({ unitId, action, ...body }) => ({ url: `/scan/${unitId}/${action}`, method: 'post', data: body }),
      invalidatesTags: AFTER_ACTION,
    }),
    reverseUnit: build.mutation({
      query: ({ unitId, reason }) => ({ url: `/units/${unitId}/reverse`, method: 'post', data: { reason } }),
      invalidatesTags: AFTER_ACTION,
    }),
  }),
})

export const {
  useGetDispatchesQuery,
  useGetMyJobsQuery,
  useGetDispatchDefaultsQuery,
  useGetMovementQuery,
  useGetActiveUserOptionsQuery,
  useCreateDispatchMutation,
  useCancelDispatchMutation,
  useUploadProofsMutation,
  useSendDispatchProofMutation,
  useGenerateOtpMutation,
  useVerifyOtpMutation,
  useOverrideDispatchMutation,
  useCollectDispatchMutation,
  useChangePickupUnitsMutation,
  useSwapPickupUnitMutation,
  useReceivedDispatchMutation,
  useMarkDeliveredDispatchMutation,
  useTransferMovementMutation,
  useCountAccessoriesMutation,
  useLazyScanLookupQuery,
  useScanActionMutation,
  useReverseUnitMutation,
} = dispatchApi

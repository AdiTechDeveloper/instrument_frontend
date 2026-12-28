import { baseApi } from '../api/baseApi'

// M8: vendor repairs (repair-out), standby cases, emergencies, repair invoice.
// Every action can change unit status, so units / movements / dispatches refresh too.
const COMMON = [
  { type: 'Unit', id: 'LIST' },
  'Unit',
  { type: 'Movement', id: 'ANY' },
  { type: 'Dispatch', id: 'LIST' },
  { type: 'Repair', id: 'LIST' },
  'Repair',
]
const VR = [{ type: 'VendorRepair', id: 'LIST' }, 'VendorRepair', ...COMMON]
const SB = [{ type: 'Standby', id: 'LIST' }, 'Standby', ...COMMON]
const EM = [{ type: 'Emergency', id: 'LIST' }, 'Emergency', ...COMMON, { type: 'Sale', id: 'LIST' }]

export const serviceApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ---- Vendor repairs. params: { page, state: open|overdue|closed|cancelled, vendor_id, search }
    getVendorRepairs: build.query({
      query: (params) => ({ url: '/vendor-repairs', params }),
      providesTags: [{ type: 'VendorRepair', id: 'LIST' }],
    }),
    getVendorRepair: build.query({
      query: (id) => ({ url: `/vendor-repairs/${id}` }),
      providesTags: (r, e, id) => [{ type: 'VendorRepair', id }],
    }),
    createVendorRepair: build.mutation({
      query: (body) => ({ url: '/vendor-repairs', method: 'post', data: body }),
      invalidatesTags: VR,
    }),
    receiveFromVendor: build.mutation({
      query: ({ id, ...body }) => ({ url: `/vendor-repairs/${id}/receive`, method: 'post', data: body }),
      invalidatesTags: VR,
    }),
    cancelVendorRepair: build.mutation({
      query: ({ id, reason }) => ({ url: `/vendor-repairs/${id}/cancel`, method: 'post', data: { reason } }),
      invalidatesTags: VR,
    }),

    // ---- Standby cases. params: { page, status: open|closed, hospital_id, search }
    getStandbyCases: build.query({
      query: (params) => ({ url: '/standby-cases', params }),
      providesTags: [{ type: 'Standby', id: 'LIST' }],
    }),
    getStandbyCase: build.query({
      query: (id) => ({ url: `/standby-cases/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Standby', id }],
    }),
    openStandbyCase: build.mutation({
      query: (body) => ({ url: '/standby-cases', method: 'post', data: body }),
      invalidatesTags: SB,
    }),
    giveStandbyUnit: build.mutation({
      query: ({ id, ...body }) => ({ url: `/standby-cases/${id}/give`, method: 'post', data: body }),
      invalidatesTags: SB,
    }),
    replaceStandbyUnit: build.mutation({
      query: ({ id, ...body }) => ({ url: `/standby-cases/${id}/replace`, method: 'post', data: body }),
      invalidatesTags: SB,
    }),
    // Machine A cannot be repaired: the customer keeps our standby unit(s) -> sale + tax invoice
    keepStandbyUnits: build.mutation({
      query: ({ id, ...body }) => ({ url: `/standby-cases/${id}/keep`, method: 'post', data: body }),
      invalidatesTags: [...SB, { type: 'Sale', id: 'LIST' }],
    }),
    closeStandbyCase: build.mutation({
      query: ({ id, ...body }) => ({ url: `/standby-cases/${id}/close`, method: 'post', data: body }),
      invalidatesTags: SB,
    }),

    // ---- Emergencies. params: { page, state: active|overdue|closed|cancelled, hospital_id, search }
    getEmergencies: build.query({
      query: (params) => ({ url: '/emergencies', params }),
      providesTags: [{ type: 'Emergency', id: 'LIST' }],
    }),
    getEmergency: build.query({
      query: (id) => ({ url: `/emergencies/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Emergency', id }],
    }),
    createEmergency: build.mutation({
      query: (body) => ({ url: '/emergencies', method: 'post', data: body }),
      invalidatesTags: EM,
    }),
    convertEmergency: build.mutation({
      query: ({ id, ...body }) => ({ url: `/emergencies/${id}/convert`, method: 'post', data: body }),
      invalidatesTags: EM,
    }),
    extendEmergency: build.mutation({
      query: ({ id, expected_return_date, reason }) => ({ url: `/emergencies/${id}/extend`, method: 'post', data: { expected_return_date, reason } }),
      invalidatesTags: EM,
    }),
    cancelEmergency: build.mutation({
      query: ({ id, reason }) => ({ url: `/emergencies/${id}/cancel`, method: 'post', data: { reason } }),
      invalidatesTags: EM,
    }),

    // ---- Repair invoice (REP series) on a repair-in
    createRepairInvoice: build.mutation({
      query: ({ id, ...body }) => ({ url: `/repairs/${id}/invoice`, method: 'post', data: body }),
      invalidatesTags: (r, e, { id }) => [{ type: 'Repair', id }],
    }),
  }),
})

export const {
  useGetVendorRepairsQuery,
  useGetVendorRepairQuery,
  useCreateVendorRepairMutation,
  useReceiveFromVendorMutation,
  useCancelVendorRepairMutation,
  useGetStandbyCasesQuery,
  useGetStandbyCaseQuery,
  useOpenStandbyCaseMutation,
  useGiveStandbyUnitMutation,
  useReplaceStandbyUnitMutation,
  useKeepStandbyUnitsMutation,
  useCloseStandbyCaseMutation,
  useGetEmergenciesQuery,
  useGetEmergencyQuery,
  useCreateEmergencyMutation,
  useConvertEmergencyMutation,
  useCancelEmergencyMutation,
  useExtendEmergencyMutation,
  useCreateRepairInvoiceMutation,
} = serviceApi

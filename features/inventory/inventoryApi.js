import { baseApi } from '../api/baseApi'

// M4: purchases, units (stock), accessories stock, repair-in.
// After a purchase / repair-in both units and stock must refresh, hence the Unit + BatchStock tags.
const PURCHASES = { type: 'Purchase', id: 'LIST' }
const UNITS = { type: 'Unit', id: 'LIST' }
const BATCH = { type: 'BatchStock', id: 'LIST' }
const REPAIRS = { type: 'Repair', id: 'LIST' }

export const inventoryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ---- Purchases
    getPurchases: build.query({
      // params: { page, per_page, search, from, to, sort, direction }
      query: (params) => ({ url: '/purchases', params }),
      providesTags: [PURCHASES],
    }),
    getPurchase: build.query({
      query: (id) => ({ url: `/purchases/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Purchase', id }],
    }),
    createPurchase: build.mutation({
      query: (body) => ({ url: '/purchases', method: 'post', data: body }),
      invalidatesTags: [PURCHASES, UNITS, BATCH],
    }),

    // ---- Units
    getUnits: build.query({
      // params: { scope: own|repair|all, page, per_page, search, status, manufacturer_id,
      //           category_id, subcategory_id, product_id, sort, direction }
      query: (params) => ({ url: '/units', params }),
      providesTags: [UNITS],
    }),
    getUnit: build.query({
      query: (id) => ({ url: `/units/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Unit', id }],
    }),
    // Exact match by a scanned / typed serial
    lookupUnit: build.query({
      query: (q) => ({ url: '/units/lookup', params: { q } }),
      keepUnusedDataFor: 0,
    }),
    getUnitStatuses: build.query({
      query: () => ({ url: '/unit-statuses' }),
      keepUnusedDataFor: 3600,
    }),

    // ---- Accessories (batch products) stock
    getBatchStocks: build.query({
      // params: { page, per_page, search, manufacturer_id, category_id, subcategory_id, low_only }
      query: (params) => ({ url: '/batch-stocks', params }),
      providesTags: [BATCH],
    }),

    // ---- Repairs
    getRepairs: build.query({
      // params: { page, per_page, search, status, hospital_id, standby_needed }
      query: (params) => ({ url: '/repairs', params }),
      providesTags: [REPAIRS],
    }),
    getRepair: build.query({
      query: (id) => ({ url: `/repairs/${id}` }),
      providesTags: (r, e, id) => [{ type: 'Repair', id }],
    }),
    // body = FormData (with photos)
    createRepair: build.mutation({
      query: (formData) => ({ url: '/repairs', method: 'post', data: formData }),
      invalidatesTags: [REPAIRS, UNITS],
    }),
    // Cancel the job before the pickup (the machines stay with the customer)
    cancelRepair: build.mutation({
      query: ({ id, reason }) => ({ url: `/repairs/${id}/cancel`, method: 'post', data: { reason } }),
      // Its standby units at the office go back to stock and the standby case may close
      invalidatesTags: (r, e, { id }) => [REPAIRS, UNITS, { type: 'Repair', id }, { type: 'Movement', id: 'ANY' }, { type: 'Dispatch', id: 'LIST' }, 'Standby', 'BatchStock'],
    }),

    // A machine booked "to identify" reached the office: { unit_id } (found by serial) or { product_id, mfr_serial_no } (new)
    identifyRepairMachine: build.mutation({
      query: ({ id, itemId, ...body }) => ({ url: `/repairs/${id}/items/${itemId}/identify`, method: 'post', data: body }),
      invalidatesTags: (r, e, { id }) => [REPAIRS, UNITS, { type: 'Repair', id }, { type: 'Movement', id: 'ANY' }, { type: 'Dispatch', id: 'LIST' }, 'Standby'],
    }),

    // ---- Dropdowns of other modules, with extra fields
    getProductOptions: build.query({
      // each option: { value, label, type, is_active, manufacturer }
      query: (params) => ({ url: '/products/options', params }),
      providesTags: [{ type: 'Product', id: 'LIST' }],
    }),
    getDoctorOptions: build.query({
      query: (params) => ({ url: '/doctors/options', params }),
      providesTags: [{ type: 'Doctor', id: 'LIST' }],
    }),
  }),
})

export const {
  useGetPurchasesQuery,
  useGetPurchaseQuery,
  useCreatePurchaseMutation,
  useGetUnitsQuery,
  useLazyGetUnitsQuery,
  useGetUnitQuery,
  useLazyLookupUnitQuery,
  useGetUnitStatusesQuery,
  useGetBatchStocksQuery,
  useGetRepairsQuery,
  useGetRepairQuery,
  useCreateRepairMutation,
  useCancelRepairMutation,
  useIdentifyRepairMachineMutation,
  useGetProductOptionsQuery,
  useGetDoctorOptionsQuery,
} = inventoryApi

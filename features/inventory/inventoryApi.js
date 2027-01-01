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
    // Costs added later (or corrected); line totals and the purchase total are worked out again
    updatePurchaseCosts: build.mutation({
      query: ({ id, items }) => ({ url: `/purchases/${id}/costs`, method: 'put', data: { items } }),
      invalidatesTags: (r, e, { id }) => [PURCHASES, { type: 'Purchase', id }, UNITS, 'Unit'],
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
    // Correct the manufacturer serial (plate). Our serial and its QR label stay the same ({ mfr_serial_no })
    updateMfrSerial: build.mutation({
      query: ({ id, ...body }) => ({ url: `/units/${id}/mfr-serial`, method: 'put', data: body }),
      invalidatesTags: (r, e, { id }) => [UNITS, { type: 'Unit', id }, { type: 'Movement', id: 'ANY' }],
    }),
    // Our machine under repair at the office works: back to stock ({ note? })
    unitToStock: build.mutation({
      query: ({ id, ...body }) => ({ url: `/units/${id}/to-stock`, method: 'post', data: body }),
      invalidatesTags: (r, e, { id }) => [UNITS, { type: 'Unit', id }, REPAIRS, 'Repair', { type: 'Movement', id: 'ANY' }],
    }),
    // Our machine is not worth repairing: written off for good ({ reason })
    scrapUnit: build.mutation({
      query: ({ id, ...body }) => ({ url: `/units/${id}/scrap`, method: 'post', data: body }),
      invalidatesTags: (r, e, { id }) => [UNITS, { type: 'Unit', id }, REPAIRS, 'Repair', { type: 'Movement', id: 'ANY' }],
    }),
    getUnitStatuses: build.query({
      query: () => ({ url: '/unit-statuses' }),
      keepUnusedDataFor: 3600,
    }),

    // ---- Accessories (batch products) stock
    // Machines and accessories at or below their low stock alert level
    getLowStock: build.query({
      query: () => ({ url: '/stock/low' }),
      providesTags: [UNITS, BATCH, { type: 'Product', id: 'LIST' }],
    }),

    getBatchStocks: build.query({
      // params: { page, per_page, search, manufacturer_id, category_id, subcategory_id, low_only }
      query: (params) => ({ url: '/batch-stocks', params }),
      providesTags: [BATCH],
    }),
    // One pack of an accessory by its scanned / typed code (each pack has its own QR label). The caller shows a 404.
    lookupPack: build.query({
      query: (code) => ({ url: '/packs/lookup', params: { code }, skipGlobalError: true }),
      keepUnusedDataFor: 0,
    }),
    // Packs of one accessory. params: { productId, status, search, page, per_page }
    getProductPacks: build.query({
      query: ({ productId, ...params }) => ({ url: `/products/${productId}/packs`, params }),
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

    // Buyback: the customer takes new machine(s) from our stock and gives their machine to us. Makes a sale (challan).
    // body: { repair_item_id?, invoice_date, reminder_lead_days, notes?, old_machine: 'repair' | 'stock', units, accessories }
    // Buyback: { hospital_id, machines: [{ repair_item_id, old_machine }], ...sale body } (old machines of one or more repair jobs)
    createBuyback: build.mutation({
      query: (body) => ({ url: '/buybacks', method: 'post', data: body }),
      invalidatesTags: [REPAIRS, UNITS, 'Unit', 'Repair', { type: 'Movement', id: 'ANY' }, { type: 'Dispatch', id: 'LIST' },
        'Standby', 'BatchStock', { type: 'Sale', id: 'LIST' }, 'Sale'],
    }),

    // Buyback by direct exchange (no repair job): old machines here now or to collect at the hospital
    createDirectBuyback: build.mutation({
      query: (body) => ({ url: '/buybacks/direct', method: 'post', data: body }),
      invalidatesTags: [UNITS, 'Unit', { type: 'Movement', id: 'ANY' }, { type: 'Dispatch', id: 'LIST' },
        'BatchStock', { type: 'Sale', id: 'LIST' }, 'Sale'],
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
  useUpdatePurchaseCostsMutation,
  useGetUnitsQuery,
  useLazyGetUnitsQuery,
  useGetUnitQuery,
  useUnitToStockMutation,
  useUpdateMfrSerialMutation,
  useScrapUnitMutation,
  useLazyLookupUnitQuery,
  useGetUnitStatusesQuery,
  useGetBatchStocksQuery,
  useLazyLookupPackQuery,
  useGetProductPacksQuery,
  useGetLowStockQuery,
  useGetRepairsQuery,
  useGetRepairQuery,
  useCreateRepairMutation,
  useCancelRepairMutation,
  useCreateBuybackMutation,
  useCreateDirectBuybackMutation,
  useIdentifyRepairMachineMutation,
  useGetProductOptionsQuery,
  useGetDoctorOptionsQuery,
} = inventoryApi

import { createApi } from '@reduxjs/toolkit/query/react'
import { axiosBaseQuery } from '../../src/lib/axiosBaseQuery'

// One base API. Each module (manufacturers, categories) adds its own endpoints to it.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: [
    'Manufacturer', 'Category', 'Subcategory', 'Product', 'Hospital', 'Doctor', 'User', 'Vendor', 'Setting',
    'Purchase', 'Unit', 'BatchStock', 'Repair', 'Dispatch', 'Movement', 'Sale', 'Demo', 'VendorRepair', 'Standby', 'Emergency', 'Alert', 'Dashboard', 'Amc', 'AiChat',
  ],
  endpoints: () => ({}),
})
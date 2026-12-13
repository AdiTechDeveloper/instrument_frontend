import { createApi } from '@reduxjs/toolkit/query/react'
import { axiosBaseQuery } from '../../src/lib/axiosBaseQuery'

// Ek hi base API. Har module (manufacturers, categories) isme apne endpoints jodta hai.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: [
    'Manufacturer', 'Category', 'Subcategory', 'Product', 'Hospital', 'Doctor', 'User', 'Vendor', 'Setting',
    'Purchase', 'Unit', 'BatchStock', 'Repair', 'Dispatch', 'Movement', 'Sale', 'Demo', 'VendorRepair', 'Standby', 'Emergency', 'Alert', 'Dashboard',
  ],
  endpoints: () => ({}),
})
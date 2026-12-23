import { useState } from 'react'

import { useGetSalesDefaultsQuery } from '../../features/sales/salesApi'

/**
 * Days before the end for the warranty expiry reminder on a sale form: what the user chose, or the
 * Settings default (warranty_reminder_lead_days) while nothing has been chosen yet.
 */
export default function useReminderLead(initial = null) {
  const { data } = useGetSalesDefaultsQuery()
  const [days, setDays] = useState(initial)
  return [days ?? String(data?.data?.warranty_reminder_lead_days ?? 30), setDays]
}

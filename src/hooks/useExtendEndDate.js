import { useExtendDemoMutation } from '../../features/demos/demosApi'
import { useExtendEmergencyMutation } from '../../features/service/serviceApi'

/** The "new end date" call of a demo or an emergency: [extend({ id, expected_return_date, reason }), { isLoading }]. */
export default function useExtendEndDate(kind) {
  const demo = useExtendDemoMutation()
  const emergency = useExtendEmergencyMutation()

  return kind === 'emergency' ? emergency : demo
}

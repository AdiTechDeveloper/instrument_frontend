import { Link, useParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import { useConvertEmergencyMutation, useGetEmergencyQuery } from '../../features/service/serviceApi'
import { useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import ConvertToSaleForm from '../componenets/sales/ConvertToSaleForm'

// Emergency -> sale (the hospital kept the machine). Form: componenets/sales/ConvertToSaleForm.jsx
export default function EmergencyConvertPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const { data, isLoading } = useGetEmergencyQuery(id)
  const { data: productData, isLoading: productsLoading } = useGetProductOptionsQuery({})
  const [convert, { isLoading: converting }] = useConvertEmergencyMutation()

  if (isLoading || productsLoading) return <p className="text-slate-500">Loading...</p>
  const em = data?.data
  if (!em || !em.can.convert || !can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">Convert to sale</h1>
        <p className="mt-2 text-sm text-slate-600">
          This emergency cannot be converted now. A unit must be at the hospital, and you need "sales.create" and "See prices".
        </p>
        <Link to={`/emergencies/${id}`} className="mt-4 btn btn-secondary">Back</Link>
      </div>
    )
  }

  return (
    <ConvertToSaleForm
      source={em}
      products={productData?.data ?? []}
      atStatus="on_emergency"
      convert={convert}
      isLoading={converting}
      backTo={`/emergencies/${em.id}`}
      backLabel={`Emergency #${em.id}`}
    />
  )
}

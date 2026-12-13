import { Link, useParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import { useConvertDemoMutation, useGetDemoQuery } from '../../features/demos/demosApi'
import { useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import ConvertToSaleForm from '../componenets/sales/ConvertToSaleForm'

// Demo -> sale. Form: componenets/sales/ConvertToSaleForm.jsx
export default function DemoConvertPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const { data, isLoading } = useGetDemoQuery(id)
  const { data: productData, isLoading: productsLoading } = useGetProductOptionsQuery({})
  const [convertDemo, { isLoading: converting }] = useConvertDemoMutation()

  if (isLoading || productsLoading) return <p className="text-slate-500">Loading...</p>
  const demo = data?.data
  if (!demo || !demo.can.convert || !can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">Convert to sale</h1>
        <p className="mt-2 text-sm text-slate-600">
          This demo cannot be converted now. A unit must be at the hospital (On demo), and you need the "sales.create" and "See prices" access.
        </p>
        <Link to={`/demos/${id}`} className="mt-4 btn btn-secondary">Back to demo</Link>
      </div>
    )
  }

  return (
    <ConvertToSaleForm
      source={demo}
      products={productData?.data ?? []}
      atStatus="on_demo"
      convert={convertDemo}
      isLoading={converting}
      backTo={`/demos/${demo.id}`}
      backLabel={`Demo #${demo.id}`}
    />
  )
}


import { Link, useParams } from 'react-router-dom'

import usePermission from '../hooks/usePermission'
import { useGetStandbyCaseQuery, useKeepStandbyUnitsMutation } from '../../features/service/serviceApi'
import { useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import ConvertToSaleForm from '../componenets/sales/ConvertToSaleForm'

/**
 * Standby case: the customer's machine (A) cannot be repaired and the customer keeps our standby unit(s) for good.
 * A normal sale (delivery challan; the tax invoice later with "Make sale bill"; price 0 by default, can be changed). If we sold A, its warranty / AMC is copied;
 * if not, enter the warranty / AMC, counted from the standby day. A becomes ours (it stays under repair).
 * Form: componenets/sales/ConvertToSaleForm.jsx (with out_units shaped like items).
 */
export default function StandbyKeepPage() {
  const { id } = useParams()
  const { can } = usePermission()
  const { data, isLoading } = useGetStandbyCaseQuery(id)
  const { data: productData, isLoading: productsLoading } = useGetProductOptionsQuery({})
  const [keep, { isLoading: saving }] = useKeepStandbyUnitsMutation()

  if (isLoading || productsLoading) return <p className="text-slate-500">Loading...</p>
  const c = data?.data
  if (!c || !c.can.keep || !can('prices.view')) {
    return (
      <div className="card p-6">
        <h1 className="page-title">Customer keeps the standby unit</h1>
        <p className="mt-2 text-sm text-slate-600">
          {c?.status === 'open' && c?.close_blocker === null
            ? 'Nothing to sell here.'
            : 'Not possible now. A standby unit must be at the hospital, the customer\'s machine must be with us (under repair or at the vendor), and you need "sales.create" and "See prices".'}
        </p>
        <Link to={`/standby/${id}`} className="mt-4 btn btn-secondary">Back</Link>
      </div>
    )
  }

  const a = c.customer_unit
  // The form expects "items": out_units in that shape
  const source = {
    id: c.id,
    hospital: c.hospital,
    doctor: c.doctor,
    items: c.out_units.map((u) => ({
      id: `${u.movement_id}-${u.id}`,
      outcome: 'out',
      unit: { id: u.id, serial_no: u.serial_no, status: u.status },
      product: { id: u.product_id, name: u.product },
      // The bill is for 0 (a machine for a machine); can be changed
      unit_price: '0',
      keep_warranty: u.keep_warranty,
    })),
    accessories: (c.out_accessories ?? [])
      .filter((x) => x.pending > 0)
      .map((x) => ({ item_id: x.item_id, product: { id: x.product_id, name: x.product }, pending: x.pending })),
  }
  const sale = a?.original_sale

  return (
    <ConvertToSaleForm
      source={source}
      products={productData?.data ?? []}
      atStatus="on_standby"
      convert={keep}
      isLoading={saving}
      backTo={`/standby/${c.id}`}
      backLabel={`Standby case #${c.id}`}
      title="Customer keeps the standby unit"
      intro={
        `Their machine ${a?.serial_no ?? ''} could not be repaired. The ticked standby units are sold to them now (delivery challan; the tax invoice is made from the sale when needed; the price is 0 by default, change it if agreed). ` +
        (a?.sold_by_us
          ? 'We sold their machine, so the new unit gets the same warranty and AMC it had (same dates, from the original sale). '
          : 'We did not sell their machine, so enter the warranty and AMC; they count from the day the standby unit went to them. ') +
        (sale?.invoice_no ? `The bill notes refer to the original ${sale.document ?? 'invoice'} ${sale.invoice_no}${sale.invoice_date ? ` dated ${sale.invoice_date}` : ''}. ` : '') +
        `Their machine becomes ours and stays "${a?.status?.label ?? 'Under repair'}" for scrap or repair later; its repair job is closed. Units not ticked stay out and are picked up as usual.`
      }
    />
  )
}

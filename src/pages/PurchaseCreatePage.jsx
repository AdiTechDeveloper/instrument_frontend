import { useMemo } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useCreatePurchaseMutation, useGetProductOptionsQuery } from '../../features/inventory/inventoryApi'
import FormField from '../componenets/ui/FormField'
import FormTextarea from '../componenets/ui/FormTextarea'
import { money } from '../lib/download'
import { numberRange } from '../lib/inputFilters'

const MAX_SERIALIZED = 200
const COST_FILTER = numberRange({ max: 99999999.99, decimals: 2 })

// Textarea ki har line ek manufacturer serial (barcode scanner bhi Enter daalta hai)
const splitSerials = (text) =>
  (text ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)

const today = () => new Date().toISOString().slice(0, 10)

const makeSchema = (productTypes, showCost) =>
  z.object({
    supplier_name: z.string().trim().min(1, 'Supplier is required').max(150),
    invoice_no: z.string().trim().min(1, 'Invoice no is required').max(50),
    invoice_date: z
      .string()
      .min(1, 'Invoice date is required')
      .refine((d) => d <= today(), 'Invoice date cannot be in the future'),
    notes: z.string().max(1000).optional(),
    items: z
      .array(
        z
          .object({
            product_id: z.string().min(1, 'Select a product'),
            qty: z.string().optional(),
            unit_cost: z.string().optional(),
            serials_text: z.string().optional(),
          })
          .superRefine((line, ctx) => {
            const type = productTypes[line.product_id]
            if (showCost) {
              const c = Number(line.unit_cost)
              if (line.unit_cost === '' || line.unit_cost === undefined || Number.isNaN(c) || c < 0) {
                ctx.addIssue({ code: 'custom', path: ['unit_cost'], message: 'Enter the cost' })
              } else if (!/^\d+(\.\d{1,2})?$/.test(line.unit_cost)) {
                ctx.addIssue({ code: 'custom', path: ['unit_cost'], message: 'At most 2 decimals' })
              }
            }
            if (type === 'serialized') {
              const serials = splitSerials(line.serials_text)
              if (serials.length === 0) {
                ctx.addIssue({ code: 'custom', path: ['serials_text'], message: 'Enter one serial per machine' })
              } else if (serials.length > MAX_SERIALIZED) {
                ctx.addIssue({ code: 'custom', path: ['serials_text'], message: `At most ${MAX_SERIALIZED} machines per line` })
              } else {
                const lower = serials.map((s) => s.toLowerCase())
                const dup = serials.find((s, i) => lower.indexOf(s.toLowerCase()) !== i)
                if (dup) ctx.addIssue({ code: 'custom', path: ['serials_text'], message: `Serial ${dup} is entered twice` })
                const long = serials.find((s) => s.length > 100)
                if (long) ctx.addIssue({ code: 'custom', path: ['serials_text'], message: 'A serial can be at most 100 characters' })
              }
            } else if (type === 'batch') {
              const q = Number(line.qty)
              if (!Number.isInteger(q) || q < 1) {
                ctx.addIssue({ code: 'custom', path: ['qty'], message: 'Enter a quantity of 1 or more' })
              }
            }
          })
      )
      .min(1, 'Add at least one line')
      .max(100, 'At most 100 lines'),
  })

const EMPTY_LINE = { product_id: '', qty: '1', unit_cost: '', serials_text: '' }

export default function PurchaseCreatePage() {
  const navigate = useNavigate()
  const { can } = usePermission()
  const showCost = can('prices.view')

  const { data: productData } = useGetProductOptionsQuery({ is_active: true })
  const products = useMemo(() => productData?.data ?? [], [productData])
  const productTypes = useMemo(() => Object.fromEntries(products.map((p) => [String(p.value), p.type])), [products])

  const schema = useMemo(() => makeSchema(productTypes, showCost), [productTypes, showCost])
  const [createPurchase, { isLoading }] = useCreatePurchaseMutation()

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { supplier_name: '', invoice_no: '', invoice_date: today(), notes: '', items: [EMPTY_LINE] },
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const lines = useWatch({ control, name: 'items' })

  const lineQty = (line) =>
    productTypes[line?.product_id] === 'serialized' ? splitSerials(line?.serials_text).length : Number(line?.qty) || 0
  const total = (lines ?? []).reduce((sum, l) => sum + lineQty(l) * (Number(l?.unit_cost) || 0), 0)

  // Server ke 422 errors form fields par. items.0.mfr_serials.3 -> us line ka serials box.
  const applyErrors = (payload) => {
    const errs = payload?.errors ?? {}
    Object.entries(errs).forEach(([key, messages]) => {
      const m = key.match(/^items\.(\d+)\.(mfr_serials|qty|unit_cost|product_id)/)
      if (m) {
        const field = m[2] === 'mfr_serials' || (m[2] === 'qty' && productTypes[lines?.[m[1]]?.product_id] === 'serialized')
          ? 'serials_text'
          : m[2]
        setError(`items.${m[1]}.${field}`, { type: 'server', message: messages[0] })
      } else {
        setError(key, { type: 'server', message: messages[0] })
      }
    })
    return Object.keys(errs).length > 0
  }

  const onSubmit = async (values) => {
    const body = {
      supplier_name: values.supplier_name.trim(),
      invoice_no: values.invoice_no.trim(),
      invoice_date: values.invoice_date,
      notes: values.notes?.trim() || null,
      items: values.items.map((l) => {
        const serialized = productTypes[l.product_id] === 'serialized'
        const serials = serialized ? splitSerials(l.serials_text) : undefined
        return {
          product_id: Number(l.product_id),
          qty: serialized ? serials.length : Number(l.qty),
          ...(showCost ? { unit_cost: l.unit_cost } : {}),
          ...(serialized ? { mfr_serials: serials } : {}),
        }
      }),
    }

    try {
      const res = await createPurchase(body).unwrap()
      const units = res.data.items.reduce((n, i) => n + i.units.length, 0)
      toast.success(units ? `Purchase saved. ${units} unit(s) created.` : 'Purchase saved.')
      navigate(`/purchases/${res.data.id}`)
    } catch (err) {
      if (!applyErrors(err?.data) && err?.status === 422) toast.error(err.data?.message ?? 'Please check the form.')
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">New purchase</h1>
        <Link to="/purchases" className="btn btn-secondary">Cancel</Link>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="card grid gap-4 p-5 sm:grid-cols-3">
          <FormField label="Supplier" maxLength={150} registration={register('supplier_name')} error={errors.supplier_name} />
          <FormField label="Invoice no" maxLength={50} registration={register('invoice_no')} error={errors.invoice_no} />
          <FormField label="Invoice date" type="date" max={today()} registration={register('invoice_date')} error={errors.invoice_date} />
          <div className="sm:col-span-3">
            <FormTextarea label="Notes (optional)" rows={2} maxLength={1000} registration={register('notes')} error={errors.notes} />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between border-b px-5 py-3">
            <h2 className="font-semibold">Items</h2>
            <span className="text-xs text-slate-500">
              Serialized products: one manufacturer serial per line. Our serial and label are generated on save.
            </span>
          </div>

          <div className="divide-y">
            {fields.map((field, index) => {
              const line = lines?.[index]
              const type = productTypes[line?.product_id]
              const itemErrors = errors.items?.[index]
              const qty = lineQty(line)

              return (
                <div key={field.id} className="grid gap-3 p-5 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <label className="label mb-1.5 block">Product</label>
                    <select {...register(`items.${index}.product_id`)} className={`input ${itemErrors?.product_id ? 'input-error' : ''}`}>
                      <option value="">Select product</option>
                      {products.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label} — {p.manufacturer} {p.type === 'batch' ? '(qty)' : ''}
                        </option>
                      ))}
                    </select>
                    {itemErrors?.product_id && <p className="mt-1 text-xs text-red-600">{itemErrors.product_id.message}</p>}
                    {type && (
                      <span className={`badge mt-2 ${type === 'batch' ? 'badge-purple' : 'badge-blue'}`}>
                        {type === 'batch' ? 'Counted by quantity' : 'One unit per serial'}
                      </span>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    {type === 'serialized' ? (
                      <>
                        <label className="label mb-1.5 block">Qty</label>
                        <div className="input bg-slate-50">{qty}</div>
                      </>
                    ) : (
                      <FormField label="Qty" type="number" min={1} registration={register(`items.${index}.qty`)} error={itemErrors?.qty} />
                    )}
                  </div>

                  {showCost && (
                    <div className="md:col-span-2">
                      <FormField
                        label="Unit cost (₹)"
                        filter={COST_FILTER}
                        inputMode="decimal"
                        registration={register(`items.${index}.unit_cost`)}
                        error={itemErrors?.unit_cost}
                      />
                    </div>
                  )}

                  <div className={`${showCost ? 'md:col-span-2' : 'md:col-span-4'} flex items-end justify-between gap-2`}>
                    {showCost && <div className="pb-2 text-sm text-slate-600">{money(qty * (Number(line?.unit_cost) || 0))}</div>}
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      className="btn btn-secondary btn-sm ml-auto"
                      aria-label="Remove line"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {type === 'serialized' && (
                    <div className="md:col-span-12">
                      <FormTextarea
                        label={`Manufacturer serials (${qty})`}
                        rows={Math.min(8, Math.max(3, qty + 1))}
                        placeholder={'SN-0001\nSN-0002'}
                        registration={register(`items.${index}.serials_text`)}
                        error={itemErrors?.serials_text}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
            <button type="button" onClick={() => append(EMPTY_LINE)} disabled={fields.length >= 100} className="btn btn-secondary btn-sm">
              <Plus size={14} /> Add line
            </button>
            {errors.items?.message && <p className="text-xs text-red-600">{errors.items.message}</p>}
            {showCost && (
              <p className="text-sm">
                Total: <span className="font-semibold">{money(total)}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? 'Saving...' : 'Save purchase'}
          </button>
        </div>
      </form>
    </div>
  )
}

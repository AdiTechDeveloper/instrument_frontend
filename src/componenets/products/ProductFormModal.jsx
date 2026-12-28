import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import FormField from '../ui/FormField'
import FormSelect from '../ui/FormSelect'
import FormTextarea from '../ui/FormTextarea'
import FormCheckbox from '../ui/FormCheckbox'
import { requiredString, optionalString } from '../../lib/validators'
import { applyServerErrors } from '../../lib/formErrors'
import { useGetManufacturerOptionsQuery } from '../../../features/manufacturers/manufacturersApi'
import { useGetCategoryOptionsQuery } from '../../../features/categories/categoriesApi'
import { useCreateProductMutation, useUpdateProductMutation } from '../../../features/products/productsApi'
import { useGetSubcategoryOptionsQuery } from '../../../features/categories/subcategoriesApi'
import { numberRange } from '../../lib/inputFilters'
import useAddNew, { useDraft } from '../../hooks/useAddNew'


const TYPES = [
    { value: 'serialized', label: 'Serialized' },
    { value: 'batch', label: 'Batch' },
]

const gstFilter = numberRange({ max: 100, decimals: 2 })
const warrantyFilter = numberRange({ max: 120 })
const packSizeFilter = numberRange({ max: 100000 })
const reorderFilter = numberRange({ max: 100000 })

// Inputs give strings. The backend needs numbers, hence the transform.
const schema = z
    .object({
        manufacturer_id: z.string().min(1, 'Manufacturer is required').transform(Number),
        category_id: z.string().min(1, 'Category is required').transform(Number),
        subcategory_id: z.string().transform((v) => (v === '' ? null : Number(v))),
        name: requiredString('Name', 150),
        model_number: requiredString('Model number', 100),
        type: z.enum(['serialized', 'batch'], { message: 'Select a type' }),
        pack_size: z.string().trim(),
        tracks_expiry: z.boolean(),
        hsn_code: z
            .string()
            .trim()
            .refine((v) => v === '' || /^\d{4,8}$/.test(v), 'HSN code must be 4 to 8 digits')
            .transform((v) => (v === '' ? null : v)),
        gst_rate: z
            .string()
            .trim()
            .min(1, 'GST rate is required')
            .refine(
                (v) => /^\d{1,3}(\.\d{0,2})?$/.test(v) && Number(v) <= 100,
                'GST rate must be between 0 and 100 (up to 2 decimals)'
            )
            .transform(Number),
        default_warranty_months: z
            .string()
            .trim()
            .min(1, 'Warranty is required')
            .refine(
                (v) => /^\d+$/.test(v) && Number(v) <= 120,
                'Warranty must be a whole number from 0 to 120'
            )
            .transform(Number),
        // Low stock alert level; empty = no alert
        reorder_level: z
            .string()
            .trim()
            .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 100000), 'Enter a whole number from 0 to 100000, or leave it empty')
            .transform((v) => (v === '' ? null : Number(v))),
        description: optionalString('Description', 1000),
        is_active: z.boolean(),
    })
    // pack_size is required for a batch product
    .superRefine((v, ctx) => {
        if (v.type === 'batch' && (!/^\d+$/.test(v.pack_size) || Number(v.pack_size) < 1 || Number(v.pack_size) > 100000)) {
            ctx.addIssue({
                code: 'custom',
                path: ['pack_size'],
                message: 'Pack size must be a whole number from 1 to 100000',
            })
        }
    })
    // Serialized: pack_size goes as null and tracks_expiry as false
    .transform((v) => ({
        ...v,
        pack_size: v.type === 'batch' ? Number(v.pack_size) : null,
        tracks_expiry: v.type === 'batch' ? v.tracks_expiry : false,
    }))

// Outer component: waits until the manufacturer and category lists have loaded
// initial: values for a new product (e.g. the manufacturer when added from a purchase)
export default function ProductFormModal({ product, initial, onClose }) {
    const isEdit = Boolean(product)
    const manufacturers = useGetManufacturerOptionsQuery()
    const categories = useGetCategoryOptionsQuery()

    const isLoading = manufacturers.isLoading || categories.isLoading
    const isError = manufacturers.isError || categories.isError



    if (isLoading || isError) {
        return (
            <Modal title={isEdit ? 'Edit product' : 'Add product'} onClose={onClose}>
                <p className={`text-sm ${isError ? 'text-red-600' : 'text-gray-500'}`}>
                    {isError ? 'Could not load form data. Please close and try again.' : 'Loading...'}
                </p>
            </Modal>
        )
    }

    return (
        <ProductForm
            product={product}
            initial={initial}
            manufacturerOptions={manufacturers.data?.data ?? []}
            categoryOptions={categories.data?.data ?? []}
            onClose={onClose}
        />
    )
}

function ProductForm({ product, initial, manufacturerOptions, categoryOptions, onClose }) {
    const isEdit = Boolean(product)

    const [createProduct] = useCreateProductMutation()
    const [updateProduct] = useUpdateProductMutation()

    // "+ Add new" manufacturer / category / subcategory: the Products page reopens this form from the draft
    const { draft, picked } = useDraft('product-form')
    // A new category: its subcategory is not chosen yet
    const restoredForm = draft && picked?.field === 'form.category_id' ? { ...draft.form, subcategory_id: '' } : draft?.form


    const {
        register,
        control,
        handleSubmit,
        setError,
        setValue,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: restoredForm ?? {
            // Relation object (product.manufacturer.id) or plain id (product.manufacturer_id); both work
            manufacturer_id: String(product?.manufacturer?.id ?? product?.manufacturer_id ?? ''),
            category_id: String(product?.category?.id ?? product?.category_id ?? ''),
            subcategory_id: String(product?.subcategory?.id ?? product?.subcategory_id ?? ''),
            name: product?.name ?? '',
            model_number: product?.model_number ?? '',
            type: product?.type ?? 'serialized',
            pack_size: String(product?.pack_size ?? ''),
            tracks_expiry: product?.tracks_expiry ?? false,
            hsn_code: product?.hsn_code ?? '',
            gst_rate: product ? String(Number(product.gst_rate)) : '',
            default_warranty_months: product ? String(product.default_warranty_months) : '',
            reorder_level: product?.reorder_level != null ? String(product.reorder_level) : '',
            description: product?.description ?? '',
            is_active: product?.is_active ?? true,
            ...initial,
        },
    })

    const { newItem, catchNew } = useAddNew('product-form', () => ({
        product: product ?? null,
        form: getValues(),
    }))

    const categoryId = useWatch({ control, name: 'category_id' })
    const type = useWatch({ control, name: 'type' })

    // Subcategories of the chosen category (no call when no category is chosen)
    const { currentData: subData } = useGetSubcategoryOptionsQuery(
        { category_id: categoryId },
        { skip: !categoryId }
    )

    // Category changed: reset the subcategory
    const categoryReg = catchNew(register('category_id'), 'category', 'form.category_id')
    const categoryRegistration = {
        ...categoryReg,
        onChange: (e) => {
            categoryReg.onChange(e)
            setValue('subcategory_id', '')
        },
    }

    const subPlaceholder = !categoryId
        ? 'Select a category first'
        : !subData
            ? 'Loading...'
            : 'No subcategory'

    const onSubmit = async (values) => {
        try {
            if (isEdit) {
                await updateProduct({ id: product.id, ...values }).unwrap()
                toast.success('Product updated.')
            } else {
                const res = await createProduct(values).unwrap()
                toast.success('Product created.')
                // The new record goes back to a form that asked for it ("+ Add new" in a dropdown)
                onClose(res.data)
                return
            }
            onClose()
        } catch (err) {
            applyServerErrors(err?.data, setError)
        }
    }

    return (
        <Modal title={isEdit ? 'Edit product' : 'Add product'} onClose={onClose} locked={isSubmitting}>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormSelect
                        label="Manufacturer"
                        registration={catchNew(register('manufacturer_id'), 'manufacturer', 'form.manufacturer_id')}
                        error={errors.manufacturer_id}
                        options={[...newItem('manufacturer'), { value: '', label: 'Select manufacturer' }, ...manufacturerOptions]}
                    />

                    <FormSelect
                        label="Category"
                        registration={categoryRegistration}
                        error={errors.category_id}
                        options={[...newItem('category'), { value: '', label: 'Select category' }, ...categoryOptions]}
                    />

                    {/* Changing the key rebuilds the selects, so when editing the old subcategory
              still shows correctly after its options load */}
                    <FormSelect
                        key={`sub-${categoryId}-${subData ? 'ready' : 'wait'}`}
                        label="Subcategory (optional)"
                        registration={catchNew(register('subcategory_id'), 'subcategory', 'form.subcategory_id', () => ({
                            category_id: getValues('category_id'),
                        }))}
                        error={errors.subcategory_id}
                        options={[...(categoryId ? newItem('subcategory') : []), { value: '', label: subPlaceholder }, ...(subData?.data ?? [])]}
                    />

                    <FormSelect
                        label="Type"
                        registration={register('type')}
                        error={errors.type}
                        options={TYPES}
                    />

                    <FormField label="Name" registration={register('name')} error={errors.name} maxLength={150} />

                    <FormField
                        label="Model number"
                        registration={register('model_number')}
                        error={errors.model_number}
                        maxLength={100}
                    />
                </div>

                {type === 'batch' && (
                    <div className="grid gap-4 rounded border bg-gray-50 p-4 sm:grid-cols-2">
                        <FormField
                            label="Pack size"
                            registration={register('pack_size')}
                            error={errors.pack_size}
                            filter={packSizeFilter}
                            maxLength={6}
                            placeholder="e.g. 10"
                        />
                        <div className="flex items-end pb-2">
                            <FormCheckbox label="Tracks expiry" registration={register('tracks_expiry')} />
                        </div>
                    </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                    <FormField
                        label="HSN code (optional)"
                        registration={register('hsn_code')}
                        error={errors.hsn_code}
                        filter="digits"
                        maxLength={8}
                        placeholder="4 to 8 digits"
                    />
                    <FormField
                        label="GST rate (%)"
                        registration={register('gst_rate')}
                        error={errors.gst_rate}
                        filter={gstFilter}
                        maxLength={4}
                        placeholder="0 to 100"
                    />
                    <FormField
                        label="Warranty (months)"
                        registration={register('default_warranty_months')}
                        error={errors.default_warranty_months}
                        filter={warrantyFilter}
                        maxLength={3}
                        placeholder="0 to 120"
                    />
                </div>

                <div>
                    <FormField
                        label="Low stock alert at (optional)"
                        registration={register('reorder_level')}
                        error={errors.reorder_level}
                        filter={reorderFilter}
                        maxLength={6}
                        placeholder="e.g. 2"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                        {type === 'batch'
                            ? 'The team gets a "Low stock" alert when the quantity in stock is this or less.'
                            : 'The team gets a "Low stock" alert when our own machines in stock are this many or fewer.'}{' '}
                        Leave empty for no alert.
                    </p>
                </div>

                <FormTextarea
                    label="Description (optional)"
                    registration={register('description')}
                    error={errors.description}
                    maxLength={1000}
                />

                <FormCheckbox label="Active" registration={register('is_active')} />

                <div className="flex justify-end gap-3 border-t pt-4">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="btn btn-secondary"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn btn-primary"
                    >
                        {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}
                    </button>
                </div>
            </form>
        </Modal>
    )
}
import { useForm } from 'react-hook-form'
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


const TYPES = [
    { value: 'serialized', label: 'Serialized' },
    { value: 'batch', label: 'Batch' },
]

const gstFilter = numberRange({ max: 100, decimals: 2 })
const warrantyFilter = numberRange({ max: 120 })
const packSizeFilter = numberRange({ max: 100000 })

// Input se sab kuch string aata hai. Backend ko numbers chahiye, isliye transform.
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
        description: optionalString('Description', 1000),
        is_active: z.boolean(),
    })
    // Batch product ke liye pack_size zaroori hai
    .superRefine((v, ctx) => {
        if (v.type === 'batch' && (!/^\d+$/.test(v.pack_size) || Number(v.pack_size) < 1 || Number(v.pack_size) > 100000)) {
            ctx.addIssue({
                code: 'custom',
                path: ['pack_size'],
                message: 'Pack size must be a whole number from 1 to 100000',
            })
        }
    })
    // Serialized ho to pack_size null aur tracks_expiry false jayega
    .transform((v) => ({
        ...v,
        pack_size: v.type === 'batch' ? Number(v.pack_size) : null,
        tracks_expiry: v.type === 'batch' ? v.tracks_expiry : false,
    }))

// Bahar wala component: manufacturer aur category ki list aane tak ruka rehta hai
export default function ProductFormModal({ product, onClose }) {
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
            manufacturerOptions={manufacturers.data?.data ?? []}
            categoryOptions={categories.data?.data ?? []}
            onClose={onClose}
        />
    )
}

function ProductForm({ product, manufacturerOptions, categoryOptions, onClose }) {
    const isEdit = Boolean(product)

    const [createProduct] = useCreateProductMutation()
    const [updateProduct] = useUpdateProductMutation()

    const gstFilter = numberRange({ max: 100, decimals: 2 })
    const warrantyFilter = numberRange({ max: 120 })
    const packSizeFilter = numberRange({ max: 100000 })

    const {
        register,
        handleSubmit,
        setError,
        setValue,
        watch,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            // Relations object (product.manufacturer.id) ya seedha id (product.manufacturer_id), dono chalenge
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
            description: product?.description ?? '',
            is_active: product?.is_active ?? true,
        },
    })

    const categoryId = watch('category_id')
    const type = watch('type')

    // Chuni hui category ki subcategories (category khaali ho to call nahi jayegi)
    const { currentData: subData } = useGetSubcategoryOptionsQuery(
        { category_id: categoryId },
        { skip: !categoryId }
    )

    // Category badle to subcategory reset
    const categoryReg = register('category_id')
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
                await createProduct(values).unwrap()
                toast.success('Product created.')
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
                        registration={register('manufacturer_id')}
                        error={errors.manufacturer_id}
                        options={[{ value: '', label: 'Select manufacturer' }, ...manufacturerOptions]}
                    />

                    <FormSelect
                        label="Category"
                        registration={categoryRegistration}
                        error={errors.category_id}
                        options={[{ value: '', label: 'Select category' }, ...categoryOptions]}
                    />

                    {/* key badalne par select dobara bante hain, isse edit mein purani subcategory
              options aane ke baad bhi sahi select dikhti hai */}
                    <FormSelect
                        key={`sub-${categoryId}-${subData ? 'ready' : 'wait'}`}
                        label="Subcategory (optional)"
                        registration={register('subcategory_id')}
                        error={errors.subcategory_id}
                        options={[{ value: '', label: subPlaceholder }, ...(subData?.data ?? [])]}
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
                        className="rounded border px-4 py-2 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                    >
                        {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}
                    </button>
                </div>
            </form>
        </Modal>
    )
}
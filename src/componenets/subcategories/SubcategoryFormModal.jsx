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
import { useGetCategoryOptionsQuery } from '../../../features/categories/categoriesApi'
import { useCreateSubcategoryMutation, useUpdateSubcategoryMutation } from '../../../features/categories/subcategoriesApi'
import useAddNew, { useDraft } from '../../hooks/useAddNew'


// A select gives a string, so convert it to a number
const schema = z.object({
  category_id: z.string().min(1, 'Category is required').transform(Number),
  name: requiredString('Name', 120),
  description: optionalString('Description', 500),
  is_active: z.boolean(),
})

// initial: values for a new subcategory (e.g. the category when added from the product form)
export default function SubcategoryFormModal({ subcategory, initial, onClose }) {
  const isEdit = Boolean(subcategory)
  const { data, isLoading, isError } = useGetCategoryOptionsQuery()

  if (isLoading || isError) {
    return (
      <Modal title={isEdit ? 'Edit subcategory' : 'Add subcategory'} onClose={onClose}>
        <p className={`text-sm ${isError ? 'text-red-600' : 'text-gray-500'}`}>
          {isError ? 'Could not load categories. Please close and try again.' : 'Loading...'}
        </p>
      </Modal>
    )
  }

  return (
    <SubcategoryForm
      subcategory={subcategory}
      initial={initial}
      categoryOptions={data?.data ?? []}
      onClose={onClose}
    />
  )
}

function SubcategoryForm({ subcategory, initial, categoryOptions, onClose }) {
  const isEdit = Boolean(subcategory)

  const [createSubcategory] = useCreateSubcategoryMutation()
  const [updateSubcategory] = useUpdateSubcategoryMutation()

  // "+ Add new" category: the Subcategories page reopens this form from the draft
  const { draft } = useDraft('subcategory-form')

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: draft?.form ?? {
      category_id: subcategory ? String(subcategory.category_id) : '',
      name: subcategory?.name ?? '',
      description: subcategory?.description ?? '',
      is_active: subcategory?.is_active ?? true,
      ...initial,
    },
  })

  const { newItem, catchNew } = useAddNew('subcategory-form', () => ({
    subcategory: subcategory ?? null,
    form: getValues(),
  }))

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateSubcategory({ id: subcategory.id, ...values }).unwrap()
        toast.success('Subcategory updated.')
      } else {
        const res = await createSubcategory(values).unwrap()
        toast.success('Subcategory created.')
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
    <Modal title={isEdit ? 'Edit subcategory' : 'Add subcategory'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FormSelect
          label="Category"
          registration={catchNew(register('category_id'), 'category', 'form.category_id')}
          error={errors.category_id}
          options={[...newItem('category'), { value: '', label: 'Select category' }, ...categoryOptions]}
        />

        <FormField label="Name" registration={register('name')} error={errors.name} maxLength={120} />

        <FormTextarea
          label="Description (optional)"
          registration={register('description')}
          error={errors.description}
          maxLength={500}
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
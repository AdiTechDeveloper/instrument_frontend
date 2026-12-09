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


// Select ki value string aati hai, isliye number mein badalte hain
const schema = z.object({
  category_id: z.string().min(1, 'Category is required').transform(Number),
  name: requiredString('Name', 120),
  description: optionalString('Description', 500),
  is_active: z.boolean(),
})

export default function SubcategoryFormModal({ subcategory, onClose }) {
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
      categoryOptions={data?.data ?? []}
      onClose={onClose}
    />
  )
}

function SubcategoryForm({ subcategory, categoryOptions, onClose }) {
  const isEdit = Boolean(subcategory)

  const [createSubcategory] = useCreateSubcategoryMutation()
  const [updateSubcategory] = useUpdateSubcategoryMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      category_id: subcategory ? String(subcategory.category_id) : '',
      name: subcategory?.name ?? '',
      description: subcategory?.description ?? '',
      is_active: subcategory?.is_active ?? true,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateSubcategory({ id: subcategory.id, ...values }).unwrap()
        toast.success('Subcategory updated.')
      } else {
        await createSubcategory(values).unwrap()
        toast.success('Subcategory created.')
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
          registration={register('category_id')}
          error={errors.category_id}
          options={[{ value: '', label: 'Select category' }, ...categoryOptions]}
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
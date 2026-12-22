import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import FormField from '../ui/FormField'
import FormTextarea from '../ui/FormTextarea'
import FormCheckbox from '../ui/FormCheckbox'
import { requiredString, optionalString } from '../../lib/validators'
import { applyServerErrors } from '../../lib/formErrors'
import {
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
} from '../../../features/categories/categoriesApi'

const schema = z.object({
  name: requiredString('Name', 120),
  description: optionalString('Description', 500),
  is_active: z.boolean(),
})

export default function CategoryFormModal({ category, onClose }) {
  const isEdit = Boolean(category)

  const [createCategory] = useCreateCategoryMutation()
  const [updateCategory] = useUpdateCategoryMutation()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      is_active: category?.is_active ?? true,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (isEdit) {
        await updateCategory({ id: category.id, ...values }).unwrap()
        toast.success('Category updated.')
      } else {
        const res = await createCategory(values).unwrap()
        toast.success('Category created.')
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
    <Modal title={isEdit ? 'Edit category' : 'Add category'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
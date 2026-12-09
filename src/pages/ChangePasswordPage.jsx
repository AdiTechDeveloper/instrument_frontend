import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useDispatch } from 'react-redux'
import { changePassword } from  '../../features/auth/authSlice'
import FormField from '../componenets/ui/FormField'


const schema = z
  .object({
    current_password: z.string().min(1, 'Current password is required'),
    password: z.string().min(8, 'New password must be at least 8 characters'),
    password_confirmation: z.string().min(1, 'Please confirm the new password'),
  })
  .refine((v) => v.password === v.password_confirmation, {
    message: 'Passwords do not match',
    path: ['password_confirmation'],
  })
  .refine((v) => v.password !== v.current_password, {
    message: 'New password must be different from the current one',
    path: ['password'],
  })

export default function ChangePasswordPage() {
  const dispatch = useDispatch()
  const [success, setSuccess] = useState('')

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) })

  const onSubmit = async (values) => {
    setSuccess('')
    try {
      const message = await dispatch(changePassword(values)).unwrap()
      setSuccess(message || 'Your password was changed.')
      reset()   // password fields saaf
    } catch (payload) {
      const serverErrors = payload?.errors
      if (serverErrors) {
        Object.entries(serverErrors).forEach(([field, messages]) => {
          setError(field, { message: messages[0] })
        })
      } else {
        setError('root', { message: payload?.message || 'Something went wrong' })
      }
    }
  }

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 text-2xl font-semibold">Change password</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-lg bg-white p-6 shadow">
        {success && (
          <div className="rounded bg-green-50 p-3 text-sm text-green-700">{success}</div>
        )}
        {errors.root && (
          <div className="rounded bg-red-50 p-3 text-sm text-red-600">{errors.root.message}</div>
        )}

        <FormField
          label="Current password"
          type="password"
          registration={register('current_password')}
          error={errors.current_password}
        />
        <FormField
          label="New password"
          type="password"
          registration={register('password')}
          error={errors.password}
        />
        <FormField
          label="Confirm new password"
          type="password"
          registration={register('password_confirmation')}
          error={errors.password_confirmation}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {isSubmitting ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </div>
  )
}
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { changePassword } from  '../../features/auth/authSlice'
import FormField from '../componenets/ui/FormField'


const schema = z
  .object({
    current_password: z.string().min(1, 'Current password is required'),
    // Backend rule: kam se kam 8 character, ek letter aur ek number
    password: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/\d/, 'Password must contain at least one number'),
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
  const navigate = useNavigate()
  const [success, setSuccess] = useState('')
  // Admin ka diya password hai: pehle apna password rakhna zaroori
  const mustChange = useSelector((state) => state.auth.user?.must_change_password)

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
      // Dono case mein kaam ke baad dashboard par
      toast.success(mustChange ? 'Password set. Welcome!' : message || 'Your password was changed.')
      reset()   // password fields saaf
      navigate('/', { replace: true })
    } catch (payload) {
      const serverErrors = payload?.errors
      if (serverErrors) {
        Object.entries(serverErrors).forEach(([field, messages], i) => {
          setError(field, { message: messages[0] }, { shouldFocus: i === 0 })
        })
      } else {
        setError('root', { message: payload?.message || 'Something went wrong' })
      }
    }
  }

  return (
    <div className="max-w-lg">
      <h1 className="mb-4 page-title">{mustChange ? 'Set your password' : 'Change password'}</h1>

      {mustChange && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Your account was set up with a temporary password. Please choose your own password to continue.
          Use the temporary password as the current password.
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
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

        <div className="flex justify-end gap-2">
          {/* Pehli baar wala password badalna zaroori hai, isliye tab Cancel nahi */}
          {!mustChange && (
            <button type="button" onClick={() => navigate(-1)} disabled={isSubmitting} className="btn btn-secondary">
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
          >
            {isSubmitting ? 'Updating...' : 'Update password'}
          </button>
        </div>
      </form>
    </div>
  )
}
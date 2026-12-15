import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Loader2, LinkIcon } from 'lucide-react'


import FormField from '../componenets/ui/FormField'
import AuthLayout from '../componenets/layout/AuthLayout'
import { sessionExpired } from '../../features/auth/authSlice'
import { baseApi } from '../../features/api/baseApi'
import { api, csrf } from '../lib/axios'

// Backend rule: kam se kam 8 character, ek letter aur ek number
const schema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/\d/, 'Password must contain at least one number'),
    password_confirmation: z.string().min(1, 'Please confirm the new password'),
  })
  .refine((v) => v.password === v.password_confirmation, {
    message: 'Passwords do not match',
    path: ['password_confirmation'],
  })

export default function ResetPasswordPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [formError, setFormError] = useState('')

  const token = params.get('token') ?? ''
  // URL mein '+' kabhi space ban jata hai. Email mein space hota nahi, to wapas '+' kar do.
  const email = (params.get('email') ?? '').replace(/ /g, '+').toLowerCase()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', password_confirmation: '' } })

  // Link adhoora ho (token ya email gayab)
  if (!token || !email) {
    return (
      <AuthLayout title="Invalid reset link">
        <div className="card space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <LinkIcon size={24} />
          </div>
          <p className="text-sm text-slate-600">
            This password reset link is incomplete or invalid. Please request a new one.
          </p>
          <Link to="/forgot-password" className="btn btn-primary">
            Request new link
          </Link>
        </div>
      </AuthLayout>
    )
  }

  const onSubmit = async (values) => {
    setFormError('')
    try {
      await csrf()
      const res = await api.post('/auth/reset-password', { token, email, ...values })

      // Is browser mein koi purana login ho to saaf karo (backend ne sessions delete kar diye hain)
      dispatch(sessionExpired())
      dispatch(baseApi.util.resetApiState())

      toast.success(res.data?.message || 'Your password has been reset. You can sign in now.')
      navigate('/login', { replace: true })
    } catch (err) {
      if (err.response?.status !== 422) return // baaki errors ka toast interceptor de chuka hai

      const data = err.response.data
      const fieldErrors = data?.errors ?? {}

      // Password fields ke errors field ke neeche
      ;['password', 'password_confirmation'].forEach((f) => {
        if (fieldErrors[f]) setError(f, { type: 'server', message: fieldErrors[f][0] }, { shouldFocus: true })
      })

      // Token/email ke errors (invalid ya expired link) upar ke box mein
      const linkError = fieldErrors.token?.[0] || fieldErrors.email?.[0]
      const hasFieldError = fieldErrors.password || fieldErrors.password_confirmation
      if (linkError || !hasFieldError) {
        setFormError(linkError || data?.message || 'Could not reset the password.')
      }
    }
  }

  return (
    <AuthLayout title="Set a new password" subtitle="Choose a strong password for your account">
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6" autoComplete="off">
        {formError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}{' '}
            <Link to="/forgot-password" className="link-danger">
              Request a new link
            </Link>
          </div>
        )}

        <div>
          <label className="label mb-1.5 block">Email</label>
          <input value={email} readOnly disabled className="input bg-slate-50 text-slate-500" />
        </div>

        <FormField
          label="New password"
          type="password"
          registration={register('password')}
          error={errors.password}
          autoComplete="new-password"
          placeholder="Min 8 characters, letter and number"
        />

        <FormField
          label="Confirm new password"
          type="password"
          registration={register('password_confirmation')}
          error={errors.password_confirmation}
          autoComplete="new-password"
        />

        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          {isSubmitting ? 'Resetting...' : 'Reset password'}
        </button>

        <p className="text-center text-sm">
          <Link to="/login" className="link-action">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, MailCheck } from 'lucide-react'
import { api, csrf } from '../lib/axios'
import { emailField } from '../lib/validators'
import AuthLayout from '../componenets/layout/AuthLayout'
import FormField from '../componenets/ui/FormField'
import { applyServerErrors } from '../lib/formErrors'


const schema = z.object({
  email: emailField(150).transform((v) => v.toLowerCase()),
})

export default function ForgotPasswordPage() {
  const [sentMessage, setSentMessage] = useState('')
  const [formError, setFormError] = useState('')

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const onSubmit = async (values) => {
    setFormError('')
    try {
      await csrf()
      const res = await api.post('/auth/forgot-password', values)
      setSentMessage(
        res.data?.message ||
          'If this email belongs to an active account, a password reset link has been sent.'
      )
    } catch (err) {
      // 429 aur 5xx ka toast interceptor de chuka hai. 422 yahan sambhalte hain.
      if (err.response?.status === 422) {
        const handled = applyServerErrors(err.response.data, setError)
        if (!handled) setFormError(err.response.data?.message || 'Could not send the reset link.')
      }
    }
  }

  if (sentMessage) {
    return (
      <AuthLayout title="Check your email">
        <div className="card space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <MailCheck size={24} />
          </div>
          <p className="text-sm text-slate-600">{sentMessage}</p>
          <p className="text-xs text-slate-400">The link may take a minute to arrive. Check your spam folder too.</p>
          <div className="flex flex-col gap-2">
            <button onClick={() => setSentMessage('')} className="btn btn-secondary">
              Use a different email
            </button>
            <Link to="/login" className="link-action text-sm">
              Back to sign in
            </Link>
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Forgot password?" subtitle="Enter your email and we'll send you a reset link">
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
        {formError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{formError}</div>
        )}

        <FormField
          label="Email"
          registration={register('email')}
          error={errors.email}
          filter="email"
          maxLength={150}
          autoFocus
        />

        <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          {isSubmitting ? 'Sending...' : 'Send reset link'}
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
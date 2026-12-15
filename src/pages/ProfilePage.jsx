import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { updateProfile } from '../../features/auth/authSlice'
import FormField from '../componenets/ui/FormField'
import { emailField, mobileField, nameField } from '../lib/validators'
import { phoneDigits } from '../lib/inputFilters'


// Backend ke rules: name 2-120, email max 150, phone optional max 30
const schema = z.object({
    name: nameField('Name', 120).min(2, 'Name must be at least 2 characters'),
    email: emailField(150),
    phone: mobileField(),
})

export default function ProfilePage() {
    const dispatch = useDispatch()
    const user = useSelector((state) => state.auth.user)
    const navigate = useNavigate()
    const [success, setSuccess] = useState('')

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            name: user.name,
            email: user.email,
            phone: phoneDigits(user.phone),
        },
    })

    const onSubmit = async (values) => {
        setSuccess('')
        try {
            await dispatch(
                updateProfile({ ...values, phone: values.phone || null })  // khaali phone = null
            ).unwrap()
            // Kaam ho gaya: dashboard par wapas
            toast.success('Profile updated.')
            navigate('/', { replace: true })
        } catch (payload) {
            // Laravel ke field-wise errors form mein daalo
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
            <h1 className="mb-4 page-title">Edit profile</h1>

            <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
                {success && (
                    <div className="rounded bg-green-50 p-3 text-sm text-green-700">{success}</div>
                )}
                {errors.root && (
                    <div className="rounded bg-red-50 p-3 text-sm text-red-600">{errors.root.message}</div>
                )}

                <FormField label="Name" registration={register('name')} error={errors.name}
                    filter="name" maxLength={120} />

                <FormField label="Email" type="email" registration={register('email')} error={errors.email}
                    maxLength={150} />

                <FormField label="Phone (optional)" registration={register('phone')} error={errors.phone}
                    filter="phone" placeholder="10-digit mobile" />

                <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => navigate(-1)} disabled={isSubmitting} className="btn btn-secondary">
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn btn-primary"
                    >
                        {isSubmitting ? 'Saving...' : 'Save changes'}
                    </button>
                </div>
            </form>
        </div>
    )
}
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useDispatch, useSelector } from 'react-redux'
import { login } from '../../features/auth/authSlice'


// Browser mein hi pehle check: khaali ya galat email par server ko call hi nahi jayegi
const schema = z.object({
    email: z.string().min(1, 'Email is required').email('Enter a valid email'),
    password: z.string().min(1, 'Password is required'),
})

export default function LoginPage() {
    const dispatch = useDispatch()
    const { status, error } = useSelector((state) => state.auth)

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({ resolver: zodResolver(schema) })

    const onSubmit = (values) => {
        dispatch(login(values))
    }

    // Laravel ka error: { message, errors: { email: ['...'] } }
    const serverError = error?.errors?.email?.[0] || error?.message

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-100">
            <form
                onSubmit={handleSubmit(onSubmit)}
                className="w-full max-w-sm space-y-4 rounded-lg bg-white p-6 shadow"
            >
                <h1 className="text-xl font-semibold">Instrument Manager</h1>

                {serverError && (
                    <div className="rounded bg-red-50 p-3 text-sm text-red-600">
                        {serverError}
                    </div>
                )}

                <div>
                    <label className="mb-1 block text-sm">Email</label>
                    <input
                        type="email"
                        className="w-full rounded border px-3 py-2"
                        {...register('email')}
                    />
                    {errors.email && (
                        <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                    )}
                </div>

                <div>
                    <label className="mb-1 block text-sm">Password</label>
                    <input
                        type="password"
                        className="w-full rounded border px-3 py-2"
                        {...register('password')}
                    />
                    {errors.password && (
                        <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                    )}
                </div>

                <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="w-full rounded bg-blue-600 py-2 text-white disabled:opacity-50"
                >
                    {status === 'loading' ? 'Signing in...' : 'Sign in'}
                </button>
            </form>
        </div>
    )
}
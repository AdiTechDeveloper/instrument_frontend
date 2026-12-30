import { useRef, useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { saveAvatar, updateProfile } from '../../features/auth/authSlice'
import Avatar from '../componenets/ui/Avatar'
import FormField from '../componenets/ui/FormField'
import { emailField, mobileField, nameField, usernameField } from '../lib/validators'
import { phoneDigits } from '../lib/inputFilters'
import { api } from '../lib/axios'


// Backend rules: name 2-120, email max 150, phone optional max 30
const schema = z.object({
    name: nameField('Name', 120).min(2, 'Name must be at least 2 characters'),
    username: usernameField(),
    email: emailField(150),
    phone: mobileField(),
})

// A phone photo is 3-8 MB: make a 400x400 (centre square) JPEG in the browser before sending.
const AVATAR_PX = 400
function shrinkImage(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
            const side = Math.min(img.naturalWidth, img.naturalHeight)
            const out = Math.min(AVATAR_PX, side)
            const canvas = document.createElement('canvas')
            canvas.width = out
            canvas.height = out
            const ctx = canvas.getContext('2d')
            ctx.fillStyle = '#fff'
            ctx.fillRect(0, 0, out, out)
            ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out)
            URL.revokeObjectURL(url)
            canvas.toBlob(
                (blob) => (blob ? resolve(new File([blob], 'avatar.jpg', { type: 'image/jpeg' })) : reject(new Error('empty'))),
                'image/jpeg',
                0.88
            )
        }
        img.onerror = () => {
            URL.revokeObjectURL(url)
            reject(new Error('not an image'))
        }
        img.src = url
    })
}

function PhotoCard({ user }) {
    const dispatch = useDispatch()
    const fileRef = useRef(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const pick = async (e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        setError('')
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            setError('Choose a JPG, PNG or WebP photo.')
            return
        }
        setBusy(true)
        try {
            const small = await shrinkImage(file)
            await dispatch(saveAvatar(small)).unwrap()
            toast.success('Profile photo updated.')
        } catch (err) {
            setError(err?.errors?.avatar?.[0] ?? err?.message ?? 'Could not upload the photo.')
        } finally {
            setBusy(false)
        }
    }

    const remove = async () => {
        setBusy(true)
        setError('')
        try {
            await dispatch(saveAvatar(null)).unwrap()
            toast.success('Profile photo removed.')
        } catch {
            setError('Could not remove the photo.')
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="card flex flex-wrap items-center gap-4 p-6">
            <Avatar user={user} size="lg" />
            <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-medium text-slate-900">Profile photo</p>
                <p className="text-xs text-slate-500">JPG, PNG or WebP. It is cut to a square and shown in the top bar.</p>
                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn btn-secondary btn-sm">
                        <Camera size={14} /> {busy ? 'Saving...' : user.avatar_url ? 'Change photo' : 'Upload photo'}
                    </button>
                    {user.avatar_url && (
                        <button type="button" onClick={remove} disabled={busy} className="btn btn-secondary btn-sm text-red-600">
                            <Trash2 size={14} /> Remove
                        </button>
                    )}
                </div>
                {error && <p className="text-xs text-red-600">{error}</p>}
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="hidden" />
            </div>
        </div>
    )
}

export default function ProfilePage() {
    const dispatch = useDispatch()
    const user = useSelector((state) => state.auth.user)
    const navigate = useNavigate()
    const [success, setSuccess] = useState('')
    const [sending, setSending] = useState(false)

    const resendLink = async () => {
        setSending(true)
        try {
            const res = await api.post('/auth/email/verification-link')
            toast.success(res.data.message)
        } catch (err) {
            // The interceptor shows 429 / network errors; 422 is not shown by it
            if (err?.response?.status === 422) toast.error(err.response.data?.message || 'Could not send the link.')
        } finally {
            setSending(false)
        }
    }

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            name: user.name,
            username: user.username,
            // A changed email waiting for its link shows here, so saving again keeps it
            email: user.pending_email ?? user.email,
            phone: phoneDigits(user.phone),
        },
    })

    const onSubmit = async (values) => {
        setSuccess('')
        try {
            const saved = await dispatch(
                updateProfile({ ...values, phone: values.phone || null })  // empty phone = null
            ).unwrap()
            // Done: back to the dashboard
            if (saved.pending_email && saved.pending_email !== user.pending_email) {
                toast.success(`Profile updated. We have sent a link to ${saved.pending_email}. Your new email is used once you open it; until then ${saved.email} is used.`, { duration: 8000 })
            } else {
                toast.success('Profile updated.')
            }
            navigate('/', { replace: true })
        } catch (payload) {
            // Put Laravel's field errors into the form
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

            <div className="mb-4">
                <PhotoCard user={user} />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
                {success && (
                    <div className="rounded bg-green-50 p-3 text-sm text-green-700">{success}</div>
                )}
                {errors.root && (
                    <div className="rounded bg-red-50 p-3 text-sm text-red-600">{errors.root.message}</div>
                )}

                <FormField label="Name" registration={register('name')} error={errors.name}
                    filter="name" maxLength={120} />

                <div>
                    <FormField label="Username" registration={register('username')} error={errors.username}
                        filter="username" maxLength={50} autoCapitalize="none" />
                    <p className="mt-1 text-xs text-slate-500">You sign in with this username.</p>
                </div>

                <div>
                    <FormField label="Email" type="email" registration={register('email')} error={errors.email}
                        maxLength={150} />
                    {user.pending_email ? (
                        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                            Waiting for confirmation: <b>{user.pending_email}</b>. Until you open the link sent there, {user.email} is used.
                            {' '}To cancel the change, type {user.email} and save.
                            <button type="button" onClick={resendLink} disabled={sending} className="link-action ml-1">
                                {sending ? 'Sending...' : 'Send link again'}
                            </button>
                        </div>
                    ) : (
                        <p className="mt-1 text-xs text-slate-500">A new email is used only after you open the link sent to it.</p>
                    )}
                </div>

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
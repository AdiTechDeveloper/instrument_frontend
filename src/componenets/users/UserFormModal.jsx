import { useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import Modal from '../ui/Modal'
import FormField from '../ui/FormField'
import FormSelect from '../ui/FormSelect'
import FormCheckbox from '../ui/FormCheckbox'
import PermissionPicker from './PermissionPicker'
import { nameField, usernameField, emailField, mobileField } from '../../lib/validators'
import { phoneDigits } from '../../lib/inputFilters'
import { applyServerErrors } from '../../lib/formErrors'
import usePermission from '../../hooks/usePermission'
import {
  useGetAccessOptionsQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
} from '../../../features/users/usersApi'

// Password required on create; on edit, empty = keep the old password (sent as null)
const buildSchema = (isEdit) =>
  z.object({
    name: nameField('Name', 150),
    username: usernameField(),
    email: emailField(150).transform((v) => v.toLowerCase()),
    phone: mobileField(),
    password: isEdit
      ? z
          .string()
          .refine((v) => v === '' || v.length >= 8, 'Password must be at least 8 characters')
          .transform((v) => (v === '' ? null : v))
      : z
          .string()
          .min(1, 'Password is required')
          .min(8, 'Password must be at least 8 characters'),
    is_active: z.boolean(),
    role: z.enum(['admin', 'staff'], { message: 'Select a role' }),
    extra_permissions: z.array(z.string()),
  })

// Outer component: waits until the role and permission lists have loaded
export default function UserFormModal({ user, onClose }) {
  const isEdit = Boolean(user)
  const { data, isLoading, isError } = useGetAccessOptionsQuery()

  if (isLoading || isError) {
    return (
      <Modal title={isEdit ? 'Edit user' : 'Add user'} onClose={onClose}>
        <p className={`text-sm ${isError ? 'text-red-600' : 'text-gray-500'}`}>
          {isError ? 'Could not load roles and permissions. Please close and try again.' : 'Loading...'}
        </p>
      </Modal>
    )
  }

  return <UserForm user={user} access={data?.data} onClose={onClose} />
}

function UserForm({ user, access, onClose }) {
  const isEdit = Boolean(user)
  const { can } = usePermission()

  const [createUser] = useCreateUserMutation()
  const [updateUser] = useUpdateUserMutation()

  const schema = useMemo(() => buildSchema(isEdit), [isEdit])

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user?.name ?? '',
      username: user?.username ?? '',
      // A changed email waiting for its link shows here, so saving again keeps it
      email: user?.pending_email ?? user?.email ?? '',
      phone: phoneDigits(user?.phone),
      password: '',
      is_active: user?.is_active ?? true,
      role: user?.role ?? 'staff', // a new user starts with the low-access role
      extra_permissions: user?.extra_permissions ?? [],
    },
  })

  const role = useWatch({ control, name: 'role' })

  const rolePermissions = useMemo(
    () => new Set(access.roles.find((r) => r.name === role)?.permissions ?? []),
    [access.roles, role]
  )

  // A role with more permissions than yours is disabled
  const roleOptions = access.roles.map((r) => ({
    value: r.name,
    label: r.name.charAt(0).toUpperCase() + r.name.slice(1),
    disabled: !r.permissions.every((p) => can(p)),
  }))

  const onSubmit = async (values) => {
    const payload = {
      ...values,
      // Do not send as extra a permission the role already has
      extra_permissions: values.extra_permissions.filter((p) => !rolePermissions.has(p)),
    }

    try {
      if (isEdit) {
        const res = await updateUser({ id: user.id, ...payload }).unwrap()
        const saved = res.data
        toast.success(
          saved.pending_email && saved.pending_email !== user.pending_email
            ? `User updated. A link was sent to ${saved.pending_email}; the new email is used once it is opened.`
            : !saved.email_verified && saved.email !== user.email
              ? `User updated. A link to confirm the email was sent to ${saved.email}.`
              : 'User updated.',
          { duration: 6000 }
        )
      } else {
        const res = await createUser(payload).unwrap()
        toast.success(`User created. A link to confirm the email was sent to ${res.data.email}. After opening it they sign in with the username "${res.data.username}".`, { duration: 6000 })
      }
      onClose()
    } catch (err) {
      applyServerErrors(err?.data, setError)

      // Errors such as extra_permissions.0 do not show under one field, so toast them
      const keys = Object.keys(err?.data?.errors ?? {}).filter((k) => k.startsWith('extra_permissions'))
      if (keys.length) toast.error(err.data.errors[keys[0]][0])
    }
  }

  return (
    <Modal title={isEdit ? 'Edit user' : 'Add user'} onClose={onClose} locked={isSubmitting}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Name"
            registration={register('name')}
            error={errors.name}
            filter="name"
            maxLength={150}
          />
          <FormField
            label="Username (to sign in)"
            registration={register('username')}
            error={errors.username}
            filter="username"
            maxLength={50}
            placeholder="e.g. ravi.kumar"
            autoComplete="off"
            autoCapitalize="none"
          />
          <FormField
            label="Email"
            registration={register('email')}
            error={errors.email}
            filter="email"
            maxLength={150}
            autoComplete="off"
          />
          <FormField
            label="Phone (optional)"
            registration={register('phone')}
            error={errors.phone}
            filter="phone"
          />
          <p className="-mt-2 text-xs text-slate-500 sm:col-span-2">
            {isEdit && user.pending_email
              ? `Current email ${user.email} is used until the link sent to ${user.pending_email} is opened. Type ${user.email} to cancel the change.`
              : isEdit && user.email_verified
                ? 'A changed email is used only after the user opens the link sent to it. Until then the old email is used.'
                : 'A link is sent to this email. The user can sign in only after opening it, so use a real email they can open.'}
          </p>
          <FormField
            label={isEdit ? 'New password (optional)' : 'Password'}
            type="password"
            registration={register('password')}
            error={errors.password}
            placeholder={isEdit ? 'Leave empty to keep current' : 'Minimum 8 characters'}
            autoComplete="new-password"
          />
        </div>

        <FormSelect
          label="Role"
          registration={register('role')}
          error={errors.role}
          options={roleOptions}
        />

        <div>
          <p className="label mb-1">Extra permissions</p>
          <p className="mb-2 text-xs text-slate-500">
            Permissions with a grey tick come with the role. Tick only what is needed on top of the role.
          </p>
          <Controller
            name="extra_permissions"
            control={control}
            render={({ field }) => (
              <PermissionPicker
                modules={access.modules}
                special={access.special ?? []}
                rolePermissions={rolePermissions}
                value={field.value}
                onChange={field.onChange}
                canGrant={(name) => can(name)}
              />
            )}
          />
        </div>

        <FormCheckbox label="Active" registration={register('is_active')} />

        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} disabled={isSubmitting} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create user'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
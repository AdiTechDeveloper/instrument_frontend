import usePermission from "../hooks/usePermission"


// superAdmin: super admin only (e.g. the AI assistant), instead of a permission
export default function RequirePermission({ permission, superAdmin = false, children }) {
  const { can, isSuperAdmin } = usePermission()

  if (superAdmin ? !isSuperAdmin : !can(permission)) {
    return (
      <div className="card p-6">
        <h1 className="text-xl font-semibold">403 - Access denied</h1>
        <p className="mt-1 text-gray-600">You don't have permission to view this page.</p>
      </div>
    )
  }

  return children
}
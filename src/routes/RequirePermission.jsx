import usePermission from "../hooks/usePermission"


export default function RequirePermission({ permission, children }) {
  const { can } = usePermission()

  if (!can(permission)) {
    return (
      <div className="rounded-lg bg-white p-6 shadow">
        <h1 className="text-xl font-semibold">403 - Access denied</h1>
        <p className="mt-1 text-gray-600">You don't have permission to view this page.</p>
      </div>
    )
  }

  return children
}
import { useSelector } from 'react-redux'

export default function DashboardPage() {
  const user = useSelector((state) => state.auth.user)

  return (
    <div>
      <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
      <p className="text-gray-600">Role: {user.role}</p>
    </div>
  )
}
import { useDispatch, useSelector } from 'react-redux'
import { logout } from '../../features/auth/authSlice'


export default function DashboardPage() {
    const dispatch = useDispatch()
    const user = useSelector((state) => state.auth.user)

    return (
        <div className="p-8">
            <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
            <p className="text-gray-600">Role: {user.role}</p>

            <button
                onClick={() => dispatch(logout())}
                className="mt-4 rounded bg-gray-800 px-4 py-2 text-white"
            >
                Logout
            </button>
        </div>
    )
}
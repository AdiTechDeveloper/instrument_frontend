import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { RouterProvider } from 'react-router-dom'
import { router } from './routes/routes'
import { fetchMe } from '../features/auth/authSlice'




export default function App() {
  const dispatch = useDispatch()

  const isInitialized = useSelector(state => state.auth.isInitailized)
  useEffect(() => {
    console.log('App mounted, calling fetchMe')
    dispatch(fetchMe())
  }, [dispatch])


  if (!isInitialized) {
    return <div className="p-8 text-gray-500">Loading...</div>
  }
  return <RouterProvider router={router} />
}
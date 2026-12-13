import { Link } from 'react-router-dom'

// Galat / purana URL: 404 (pehle seedha dashboard par bhej dete the)
export default function NotFoundPage() {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <h1 className="page-title mt-2">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">This address does not exist, or the link is old.</p>
      <Link to="/" className="btn btn-primary mt-5">Go to dashboard</Link>
    </div>
  )
}

import { Component } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'

function Fallback({ message, onReload }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="page-title">Something went wrong</h1>
      <p className="mt-2 text-sm text-slate-600">The page could not be shown. Your data is safe; try again.</p>
      {message && import.meta.env.DEV && <pre className="mt-4 overflow-x-auto rounded bg-slate-50 p-3 text-left text-xs text-red-700">{message}</pre>}
      <div className="mt-5 flex justify-center gap-2">
        <button onClick={onReload} className="btn btn-primary">Reload</button>
        <a href="/" className="btn btn-secondary">Dashboard</a>
      </div>
    </div>
  )
}

// React Router ka errorElement: kisi page ke render mein error aaye to poori app safed na ho
export function RouteError() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
        <h1 className="page-title">Page not found</h1>
        <Link to="/" className="btn btn-primary mt-5">Go to dashboard</Link>
      </div>
    )
  }
  return <Fallback message={error?.message ?? String(error)} onReload={() => window.location.reload()} />
}

// Router ke bahar ke errors (App start) ke liye
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error', error, info)
  }

  render() {
    if (this.state.error) {
      return <Fallback message={this.state.error.message} onReload={() => window.location.reload()} />
    }
    return this.props.children
  }
}

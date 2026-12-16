
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './componenets/layout/ErrorBoundary.jsx'
import '@fontsource-variable/inter'
import { Provider } from 'react-redux'

import { Toaster } from 'react-hot-toast'
import { setUnauthorizedHandler } from './lib/axios.js'
import { store } from './store.js'
import { sessionExpired } from '../features/auth/authSlice.js'
import { baseApi } from '../features/api/baseApi.js'


setUnauthorizedHandler(() => {
  store.dispatch(sessionExpired())
  store.dispatch(baseApi.util.resetApiState())
})
createRoot(document.getElementById('root')).render(
  <Provider store={store}>

    <ErrorBoundary>
      <App />
    </ErrorBoundary>
 <Toaster position="top-right" toastOptions={{ style: { background: 'var(--toast-bg)', color: 'var(--toast-fg)' } }} />
  </Provider>

)

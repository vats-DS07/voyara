import axios from 'axios'

// ------------------------------------------------------------------
// Axios instance for the Voyara REST API (server/).
// Base URL: VITE_API_URL in client/.env, otherwise http://localhost:5000/api.
// See docs/FRONTEND_INTEGRATION.md for the response shapes expected.
// ------------------------------------------------------------------

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

// The app uses the real Express API by default. Set VITE_USE_MOCK=true in client/.env to run the
// browser-only preview (demo store) instead. Restart `npm run dev` after changing .env.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  // The API runs on Render's free plan, which sleeps when idle and can take up to a minute to wake up.
  timeout: 60000,
})

// Attach the JWT (stored after login) to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('voyara_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Requests where a 401 means "wrong credentials", not "session expired".
const AUTH_FORMS = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password', '/auth/change-password']

// Normalise errors to the shape every component reads:
//   { status, message, errors }   — `errors` maps field names to messages.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    // Server asleep or unreachable: retry a read-only (GET) request once after a short pause.
    // Requests that change data are never retried, so nothing can be sent twice.
    const cfg = error.config
    if (cfg && !error.response && (cfg.method || 'get') === 'get' && !cfg._retried) {
      cfg._retried = true
      await new Promise((resolve) => setTimeout(resolve, 3000))
      return api(cfg)
    }
    const status = error.response?.status
    const body = error.response?.data
    const message =
      body?.message ||
      (error.code === 'ECONNABORTED' ? 'The server took too long to respond.' : null) ||
      (error.request && !error.response ? 'Cannot reach the Voyara server. Is the API running?' : null) ||
      error.message
    const url = error.config?.url || ''
    if (status === 401 && !AUTH_FORMS.some((p) => url.startsWith(p))) {
      // Session expired or token invalid: sign out and return to sign-in.
      localStorage.removeItem('voyara_token')
      localStorage.removeItem('voyara_user')
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign(`/login?redirect=${encodeURIComponent(window.location.pathname)}`)
      }
    }
    return Promise.reject({ status, message, errors: body?.errors, details: body })
  },
)

export default api

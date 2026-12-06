import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authService from '../services/authService'
import { useStoreVersion } from '../store/demoStore'

const AuthContext = createContext(null)
const USER_KEY = 'voyara_user'
const TOKEN_KEY = 'voyara_token'

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

export const ROLE_HOME = { traveller: '/traveller', partner: '/partner', admin: '/admin' }
export const ROLE_LABEL = { traveller: 'Traveller', partner: 'Travel partner', admin: 'Administrator' }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const storeVersion = useStoreVersion()

  const persist = useCallback(({ token, user: nextUser }) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    setUser(nextUser)
    return nextUser
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }, [])

  // Re-validate the session: picks up profile edits, and signs out a
  // user who was suspended or whose account no longer exists.
  useEffect(() => {
    if (!readStoredUser()) return
    let cancelled = false
    authService
      .fetchMe()
      .then((fresh) => {
        if (cancelled) return
        localStorage.setItem(USER_KEY, JSON.stringify(fresh))
        setUser((u) => (JSON.stringify(u) === JSON.stringify(fresh) ? u : fresh))
      })
      .catch((err) => {
        if (!cancelled && (err.status === 401 || err.status === 403)) logout()
      })
    return () => {
      cancelled = true
    }
  }, [storeVersion, logout])

  const login = useCallback(async (credentials) => persist(await authService.login(credentials)), [persist])
  const register = useCallback(async (details) => persist(await authService.register(details)), [persist])

  const value = useMemo(() => ({ user, isAuthenticated: Boolean(user), login, register, logout }), [user, login, register, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

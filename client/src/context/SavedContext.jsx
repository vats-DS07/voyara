import { createContext, useCallback, useContext, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import useResource from '../hooks/useResource'
import { listSaved, toggleSaved } from '../services/accountService'

// Saved destinations and packages for the signed-in traveller.

const SavedContext = createContext(null)

export function SavedProvider({ children }) {
  const { user } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const enabled = user?.role === 'traveller'
  const { data, reload } = useResource(() => listSaved(), [user?._id], { enabled })
  const ids = useMemo(() => new Set(enabled ? data?.ids || [] : []), [data, enabled])

  const isSaved = useCallback((type, id) => ids.has(`${type}:${id}`), [ids])

  const toggle = useCallback(
    async (type, id, label) => {
      if (!user) {
        notify('Sign in as a traveller to save places and packages.', 'info')
        navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`)
        return
      }
      if (user.role !== 'traveller') {
        notify('Saving is available to traveller accounts.', 'info')
        return
      }
      try {
        const nowSaved = await toggleSaved(type, id)
        reload()
        notify(nowSaved ? `${label} saved to your list.` : `${label} removed from your list.`, nowSaved ? 'success' : 'info')
      } catch (err) {
        notify(err.message || 'Could not update saved items.', 'error')
      }
    },
    [user, notify, navigate, location, reload],
  )

  const count = enabled ? (data?.ids || []).length : 0
  const value = useMemo(() => ({ isSaved, toggle, count, saved: data }), [isSaved, toggle, count, data])
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSaved = () => {
  const ctx = useContext(SavedContext)
  if (!ctx) throw new Error('useSaved must be used inside <SavedProvider>')
  return ctx
}

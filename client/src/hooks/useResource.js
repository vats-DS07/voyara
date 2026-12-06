import { useCallback, useEffect, useRef, useState } from 'react'
import { useStoreVersion } from '../store/demoStore'
import { USE_MOCK } from '../services/api'

/**
 * Load data from a service function and keep it fresh.
 *   const { data, loading, error, reload } = useResource(() => listTrips(params), [params.status])
 * - `loading` is true while there is no data for the current query.
 * - In preview mode it refetches automatically when demo data changes.
 * - Call `reload()` after a mutation when talking to the real API.
 */
export default function useResource(fetcher, deps = [], { enabled = true } = {}) {
  const key = JSON.stringify(deps)
  const [state, setState] = useState({ data: undefined, error: null, key })
  const [nonce, setNonce] = useState(0)
  const storeVersion = useStoreVersion()
  const refreshKey = USE_MOCK ? storeVersion : 0
  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  })

  // A new query (different deps) starts from an empty state.
  if (state.key !== key) setState({ data: undefined, error: null, key })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetcherRef
      .current()
      .then((data) => !cancelled && setState({ data, error: null, key }))
      .catch((error) => !cancelled && setState((s) => ({ ...s, error })))
    return () => {
      cancelled = true
    }
  }, [key, enabled, nonce, refreshKey])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const loading = enabled && state.data === undefined && !state.error
  return { data: state.data, error: state.error, loading, reload }
}

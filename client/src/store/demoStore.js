import { useSyncExternalStore } from 'react'
import { createSeed } from './seed'

// ------------------------------------------------------------------
// BROWSER DEMO STORE — preview mode only. NOT a backend.
//
// Holds the demo data in this browser's localStorage so every screen
// can be clicked through before your Express API exists. Nothing here
// is shared between browsers or users, and nothing is secure.
// In Phase 5 the services stop calling this file and call your API.
// ------------------------------------------------------------------

const KEY = 'voyara_demo_db'
const VERSION = 3

const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved && saved.schemaVersion === VERSION) return saved
  } catch {
    /* corrupted or unavailable storage → reseed */
  }
  return createSeed()
}

let db = load()
let version = 0
const listeners = new Set()

const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* storage full or blocked — keep working in memory */
  }
}
persist()

const emit = () => {
  version += 1
  listeners.forEach((l) => l())
}

/** Read-only snapshot of the demo data. */
export const getDb = () => db

/**
 * Apply a change. The mutator receives a deep copy, so a thrown error
 * leaves the stored data untouched (all-or-nothing, like a transaction).
 */
export function commit(mutator) {
  const draft = structuredClone(db)
  const result = mutator(draft)
  db = draft
  persist()
  emit()
  return result
}

export function resetDemoData() {
  db = createSeed()
  persist()
  emit()
}

export const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const getVersion = () => version

// Keep several open tabs in sync.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      db = load()
      emit()
    }
  })
}

/** Re-render when demo data changes (used by useResource to refetch). */
export const useStoreVersion = () => useSyncExternalStore(subscribe, getVersion)

export const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

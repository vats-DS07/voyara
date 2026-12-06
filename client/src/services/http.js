import api, { USE_MOCK } from './api'
import { getDb } from '../store/demoStore'

// ------------------------------------------------------------------
// Helpers shared by every service.
// Each service function has two branches:
//   USE_MOCK = true  → runs against the browser demo store (preview)
//   USE_MOCK = false → calls your Express API (docs/API_SPECIFICATION.md)
// Components only call service functions, so Phase 5 integration is
// switching VITE_USE_MOCK=false and testing each screen.
// ------------------------------------------------------------------

export { USE_MOCK }

/** Error shape used everywhere: { status, message, errors? } */
export const fail = (status, message, errors) => {
  throw { status, message, errors }
}

/** Run a demo-store operation with a short, realistic delay. */
export const mock = (fn, delay = 220) =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(fn())
      } catch (err) {
        reject(err?.message ? err : { status: 500, message: 'Something went wrong in the demo store.' })
      }
    }, delay)
  })

// --- Real API helpers -------------------------------------------------
const body = (r) => (r.data && 'data' in r.data ? r.data.data : r.data)
export const http = {
  get: (url, params) => api.get(url, { params }).then(body),
  list: (url, params) =>
    api.get(url, { params }).then((r) => ({
      items: r.data.data,
      page: r.data.page ?? 1,
      totalPages: r.data.totalPages ?? 1,
      total: r.data.total ?? r.data.data.length,
      ...(r.data.summary ? { summary: r.data.summary } : {}),
      ...(r.data.unreadCount != null ? { unreadCount: r.data.unreadCount } : {}),
    })),
  post: (url, data) => api.post(url, data).then(body),
  patch: (url, data) => api.patch(url, data).then(body),
  put: (url, data) => api.put(url, data).then(body),
  del: (url) => api.delete(url).then(body),
}

// --- Demo-store helpers ----------------------------------------------

/** The signed-in user, as the demo store knows them. */
export function currentUser(db = getDb()) {
  let id
  try {
    id = JSON.parse(localStorage.getItem('voyara_user'))?._id
  } catch {
    id = null
  }
  const user = id && db.users.find((u) => u._id === id)
  if (!user) fail(401, 'Your session has ended. Sign in again.')
  if (user.status === 'suspended') fail(403, 'This account is suspended. Contact support.')
  return user
}

export function requireRole(roles, db = getDb()) {
  const user = currentUser(db)
  if (!roles.includes(user.role)) fail(403, 'Your account does not have access to this action.')
  return user
}

export const publicUser = (u) => {
  if (!u) return null
  const { password: _p, ...rest } = u
  return rest
}

export function paginate(items, { page = 1, limit = 10 } = {}) {
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages)
  return { items: items.slice((current - 1) * limit, current * limit), page: current, totalPages, total }
}

export const todayISO = () => new Date().toISOString().slice(0, 10)
export const isPast = (date) => String(date).slice(0, 10) < todayISO()
export const daysUntil = (date) => Math.ceil((new Date(String(date).slice(0, 10)) - new Date(todayISO())) / 86400000)

export const notify = (db, recipient, type, title, message, link) =>
  db.notifications.unshift({
    _id: `n-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    recipient,
    type,
    title,
    message,
    link,
    isRead: false,
    createdAt: new Date().toISOString(),
  })

export const logActivity = (db, userId, text, link) =>
  db.activity.unshift({ _id: `a-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, user: userId, text, link, at: new Date().toISOString() })

export const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

// Profile, saved travellers, saved items, notifications, activity.
import { USE_MOCK, mock, http, fail, currentUser, requireRole, publicUser, paginate, logActivity } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { enrichDestination, enrichPackage } from '../store/selectors'

export const getMe = () => (USE_MOCK ? mock(() => publicUser(currentUser()), 0) : http.get('/users/me'))

export const updateProfile = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = currentUser(db)
          const errors = {}
          if (!values.name || values.name.trim().length < 2) errors.name = 'Enter your name.'
          if (values.phone && !/^\+?[\d\s-]{8,16}$/.test(values.phone)) errors.phone = 'Enter a phone number with 8 to 15 digits.'
          if (user.role === 'partner' && (!values.partnerProfile?.businessName || values.partnerProfile.businessName.trim().length < 2))
            errors.businessName = 'Enter your business name.'
          if (values.partnerProfile?.website && !/^https?:\/\/\S+\.\S+/.test(values.partnerProfile.website)) errors.website = 'Enter a full URL starting with https://'
          if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
          user.name = values.name.trim()
          user.phone = (values.phone || '').trim()
          if (user.role === 'traveller') user.interests = values.interests || []
          if (user.role === 'partner') user.partnerProfile = { ...user.partnerProfile, ...values.partnerProfile, verified: user.partnerProfile?.verified }
          logActivity(db, user._id, 'Updated profile')
          return publicUser(user)
        }),
      )
    : http.patch('/users/me', values)

export const changePassword = ({ currentPassword, newPassword }) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = currentUser(db)
          if (user.password !== currentPassword) fail(401, 'Your current password is incorrect.', { currentPassword: 'This is not your current password.' })
          if (!(newPassword.length >= 8 && /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword)))
            fail(400, 'Use at least 8 characters with a letter and a number.', { newPassword: 'At least 8 characters, with a letter and a number.' })
          if (newPassword === currentPassword) fail(400, 'Choose a password you have not just used.', { newPassword: 'Must differ from the current password.' })
          user.password = newPassword // demo only — the backend stores a bcrypt hash
          logActivity(db, user._id, 'Changed password')
          return { message: 'Password changed.' }
        }),
      )
    : http.patch('/auth/change-password', { currentPassword, newPassword }).then((res) => {
        // The server signs out every older token after a password change and sends a fresh one
        // for this browser, so keep it (otherwise the next request would return 401).
        if (res?.token) localStorage.setItem('voyara_token', res.token)
        return res
      })

// --- Saved travellers (co-traveller profiles used at checkout) ----------

export const listSavedTravellers = () =>
  USE_MOCK ? mock(() => requireRole(['traveller']).savedTravellers || [], 0) : http.get('/users/me/travellers')

export const saveTraveller = (values, id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const errors = {}
          if (!values.fullName || values.fullName.trim().length < 2) errors.fullName = 'Enter the full name.'
          const age = Number(values.age)
          if (values.age === '' || !Number.isInteger(age) || age < 0 || age > 120) errors.age = 'Enter an age from 0 to 120.'
          if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
          user.savedTravellers = user.savedTravellers || []
          const dup = user.savedTravellers.find((t) => t.fullName.toLowerCase() === values.fullName.trim().toLowerCase() && t._id !== id)
          if (dup) fail(409, `${dup.fullName} is already saved.`, { fullName: 'A traveller with this name is already saved.' })
          if (id) {
            const t = user.savedTravellers.find((x) => x._id === id)
            if (!t) fail(404, 'Traveller not found.')
            Object.assign(t, { fullName: values.fullName.trim(), age })
            return t
          }
          const t = { _id: uid('st'), fullName: values.fullName.trim(), age }
          user.savedTravellers.push(t)
          return t
        }),
      )
    : id
      ? http.patch(`/users/me/travellers/${id}`, values)
      : http.post('/users/me/travellers', values)

export const deleteSavedTraveller = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          user.savedTravellers = (user.savedTravellers || []).filter((t) => t._id !== id)
          return { message: 'Traveller removed.' }
        }),
      )
    : http.del(`/users/me/travellers/${id}`)

// --- Saved destinations & packages --------------------------------------

export const listSaved = () =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = currentUser(db)
        const mine = db.saved.filter((s) => s.user === user._id)
        const destinations = mine
          .filter((s) => s.itemType === 'destination')
          .map((s) => db.destinations.find((d) => d._id === s.item))
          .filter((d) => d?.isActive)
          .map((d) => enrichDestination(db, d))
        const packages = mine
          .filter((s) => s.itemType === 'package')
          .map((s) => db.packages.find((p) => p._id === s.item))
          .filter((p) => p?.status === 'published')
          .map((p) => enrichPackage(db, p))
        return { destinations, packages, ids: mine.map((s) => `${s.itemType}:${s.item}`) }
      }, 0)
    : http.get('/saved')

/** Returns true if the item is now saved, false if removed. */
export const toggleSaved = (itemType, itemId) =>
  USE_MOCK
    ? mock(
        () =>
          commit((db) => {
            const user = currentUser(db)
            const existing = db.saved.find((s) => s.user === user._id && s.itemType === itemType && s.item === itemId)
            if (existing) {
              db.saved = db.saved.filter((s) => s !== existing)
              return false
            }
            db.saved.push({ _id: uid('s'), user: user._id, itemType, item: itemId })
            return true
          }),
        0,
      )
    : http.post('/saved/toggle', { itemType, itemId }).then((r) => r.saved)

// --- Notifications -------------------------------------------------------

export const listNotifications = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = currentUser(db)
        const mine = db.notifications.filter((n) => n.recipient === user._id)
        const items = mine.filter((n) => !params.unread || !n.isRead).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        return { ...paginate(items, { page: params.page, limit: params.limit || 10 }), unreadCount: mine.filter((n) => !n.isRead).length }
      }, params.quiet ? 0 : 220)
    : http.list('/notifications', params)

export const markNotificationRead = (id, isRead = true) =>
  USE_MOCK
    ? mock(
        () =>
          commit((db) => {
            const user = currentUser(db)
            const n = db.notifications.find((x) => x._id === id && x.recipient === user._id)
            if (!n) fail(404, 'Notification not found.')
            n.isRead = isRead
            return n
          }),
        0,
      )
    : http.patch(`/notifications/${id}/read`, { isRead })

export const markAllNotificationsRead = () =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = currentUser(db)
          db.notifications.forEach((n) => n.recipient === user._id && (n.isRead = true))
          return { message: 'All caught up.' }
        }),
      )
    : http.patch('/notifications/read-all')

export const deleteNotification = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = currentUser(db)
          db.notifications = db.notifications.filter((n) => !(n._id === id && n.recipient === user._id))
          return { message: 'Notification removed.' }
        }),
      )
    : http.del(`/notifications/${id}`)

export const listMyActivity = (limit = 8) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = currentUser(db)
        return db.activity.filter((a) => a.user === user._id).slice(0, limit)
      })
    : http.get('/users/me/activity', { limit })

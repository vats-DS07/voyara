import { USE_MOCK, mock, http, fail, publicUser } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { DEMO_PASSWORD } from '../store/seed'

// ------------------------------------------------------------------
// Auth service. Components only call these functions, so switching
// from PREVIEW MODE to your real API is a one-flag change.
//
// Real mode expects the endpoints in docs/API_SPECIFICATION.md §1.
//
// PREVIEW MODE checks accounts held in this browser's demo store. It is
// NOT secure: passwords are compared in plain text and the "token" is
// not a JWT. Hashing (bcrypt) and signing JWTs belong in your server.
// ------------------------------------------------------------------

// One-click demo sign-in on the public sign-in page. The admin account is
// left out on purpose: its sign-in details are shared with examiners privately.
export const DEMO_ACCOUNTS = [
  { email: 'traveller@voyara.demo', role: 'traveller', password: DEMO_PASSWORD },
  { email: 'partner@voyara.demo', role: 'partner', password: DEMO_PASSWORD },
]

const session = (user) => ({ token: `preview.${user._id}`, user: publicUser(user) })

export const login = ({ email, password }) =>
  USE_MOCK
    ? mock(() => {
        const user = getDb().users.find((u) => u.email === email.trim().toLowerCase())
        if (!user || user.password !== password) fail(401, 'Email or password is incorrect.')
        if (user.status === 'suspended') fail(403, 'This account is suspended. Contact support to restore access.')
        return session(user)
      }, 450)
    : http.post('/auth/login', { email, password })

export const register = ({ name, email, password, role }) =>
  USE_MOCK
    ? mock(
        () =>
          commit((db) => {
            if (!['traveller', 'partner'].includes(role)) fail(400, 'Choose traveller or travel partner.')
            if (role === 'partner' && db.settings.allowPartnerSignups === false) fail(403, 'Partner sign-ups are paused right now. Contact Voyara to join.')
            const normalized = email.trim().toLowerCase()
            if (db.users.some((u) => u.email === normalized)) fail(409, 'An account with this email already exists. Sign in instead.')
            const user = {
              _id: uid('u'),
              name: name.trim(),
              email: normalized,
              password, // demo only — your backend must hash this with bcrypt
              role,
              status: 'active',
              interests: [],
              savedTravellers: [],
              createdAt: new Date().toISOString(),
              ...(role === 'partner' ? { partnerProfile: { businessName: name.trim(), city: '', since: new Date().getFullYear(), verified: false, website: '', description: '' } } : {}),
            }
            db.users.push(user)
            if (role === 'partner') {
              db.users
                .filter((u) => u.role === 'admin')
                .forEach((a) =>
                  db.notifications.unshift({ _id: uid('n'), recipient: a._id, type: 'system', title: 'New partner registered', message: `${user.name} is waiting for verification.`, link: '/admin/users', isRead: false, createdAt: new Date().toISOString() }),
                )
            }
            return session(user)
          }),
        450,
      )
    : http.post('/auth/register', { name, email, password, role })

export const fetchMe = () =>
  USE_MOCK
    ? mock(() => {
        const id = JSON.parse(localStorage.getItem('voyara_user') || 'null')?._id
        const user = getDb().users.find((u) => u._id === id)
        if (!user) fail(401, 'Your session has ended.')
        if (user.status === 'suspended') fail(403, 'This account is suspended.')
        return publicUser(user)
      }, 0)
    : http.get('/auth/me')

// PREVIEW MODE cannot send email, so it returns the reset link to show on
// screen (clearly labelled). The real API must email it and return only a message.
export const requestPasswordReset = (email) =>
  USE_MOCK
    ? mock(
        () =>
          commit((db) => {
            const user = db.users.find((u) => u.email === email.trim().toLowerCase())
            const result = { message: 'If an account exists for this email, a reset link has been sent.' }
            if (!user) return result
            const token = Math.random().toString(36).slice(2) + Date.now().toString(36)
            user.passwordResetToken = token
            user.passwordResetExpires = Date.now() + 30 * 60 * 1000
            return { ...result, previewLink: `/reset-password/${token}` }
          }),
        450,
      )
    : http.post('/auth/forgot-password', { email })

export const resetPassword = (token, password) =>
  USE_MOCK
    ? mock(
        () =>
          commit((db) => {
            const user = db.users.find((u) => u.passwordResetToken === token)
            if (!user || !user.passwordResetExpires || user.passwordResetExpires < Date.now()) fail(400, 'This reset link is invalid or has expired. Request a new one.')
            if (!(password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)))
              fail(400, 'Use at least 8 characters with a letter and a number.', { password: 'At least 8 characters, with a letter and a number.' })
            user.password = password // demo only — the backend stores a bcrypt hash
            delete user.passwordResetToken
            delete user.passwordResetExpires
            return { message: 'Password updated. You can sign in now.' }
          }),
        450,
      )
    : http.post(`/auth/reset-password/${token}`, { password })

import crypto from 'crypto'
import User from '../models/User.js'
import Settings from '../models/Settings.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { authResponse, signToken } from '../utils/token.js'
import { notifyAdmins, logActivity } from '../utils/notify.js'
import { text, lengthOf, isEmail, isStrongPassword } from '../utils/validators.js'

const PASSWORD_RULE = 'At least 8 characters, with a letter and a number.'
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

// POST /api/auth/register  { name, email, password, role }
export async function register(req, res) {
  const { name, email, password, role } = req.body

  const errors = {}
  if (lengthOf(name) < 2 || lengthOf(name) > 80) errors.name = 'Enter your name (2 to 80 characters).'
  if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  if (!isStrongPassword(password)) errors.password = PASSWORD_RULE
  if (!['traveller', 'partner'].includes(role)) errors.role = 'Choose traveller or travel partner.' // never admin
  throwIfErrors(errors)

  if (role === 'partner') {
    const settings = await Settings.getSingleton()
    if (!settings.allowPartnerSignups) throw httpError(403, 'Partner sign-ups are paused right now. Contact Voyara to join.')
  }

  const normalizedEmail = text(email).toLowerCase()
  if (await User.exists({ email: normalizedEmail })) {
    throw httpError(409, 'An account with this email already exists. Sign in instead.', { email: 'This email is already registered.' })
  }

  const user = await User.create({
    name: text(name),
    email: normalizedEmail,
    password, // hashed by the pre-save hook in the User model
    role,
    ...(role === 'partner'
      ? { partnerProfile: { businessName: text(name), since: new Date().getFullYear(), verified: false } }
      : {}),
  })

  if (role === 'partner') {
    await notifyAdmins('system', 'New partner registered', `${user.name} is waiting for verification.`, '/admin/users')
  }
  await logActivity(user._id, 'Created a Voyara account')

  res.status(201).json(authResponse(user))
}

// POST /api/auth/login  { email, password }
export async function login(req, res) {
  const { email, password } = req.body
  // typeof check: a JSON object or number as "password" must not reach bcrypt (it would throw → 500).
  if (!isEmail(email) || typeof password !== 'string' || !password) throw httpError(400, 'Enter your email and password.')

  // The password hash is excluded by default, so ask for it explicitly here.
  const user = await User.findOne({ email: text(email).toLowerCase() }).select('+password')

  // Same message for "no such email" and "wrong password", so emails cannot be discovered.
  if (!user || !(await user.matchPassword(password))) throw httpError(401, 'Email or password is incorrect.')
  if (user.status === 'suspended') throw httpError(403, 'This account is suspended. Contact support to restore access.')

  user.lastLoginAt = new Date()
  await user.save()

  res.json(authResponse(user))
}

// GET /api/auth/me  (protect)
export async function getMe(req, res) {
  res.json({ data: req.user })
}

// POST /api/auth/forgot-password  { email }
// Always answers with the same message, whether or not the email exists.
export async function forgotPassword(req, res) {
  const message = 'If an account exists for this email, a reset link has been sent.'
  if (!isEmail(req.body.email)) throw httpError(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' })

  const user = await User.findOne({ email: text(req.body.email).toLowerCase() })
  if (user) {
    const token = crypto.randomBytes(32).toString('hex')
    user.passwordResetToken = hashToken(token) // store only a hash of the token
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000) // 30 minutes
    await user.save()

    // This project has no email service. In development the link is printed in the
    // server terminal so the reset flow can be tested. It is never sent to the browser.
    const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${token}`
    if (process.env.NODE_ENV !== 'production') console.log(`[password reset] ${user.email}: ${link}`)
  }

  res.json({ message })
}

// POST /api/auth/reset-password/:token  { password }
export async function resetPassword(req, res) {
  const user = await User.findOne({
    passwordResetToken: hashToken(req.params.token),
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires')

  if (!user) throw httpError(400, 'This reset link is invalid or has expired. Request a new one.')
  // (The pre-save hook records passwordChangedAt, so every older login token stops working.)
  if (!isStrongPassword(req.body.password)) {
    throw httpError(400, 'Use at least 8 characters with a letter and a number.', { password: PASSWORD_RULE })
  }

  user.password = req.body.password
  user.passwordResetToken = undefined // one use only
  user.passwordResetExpires = undefined
  await user.save()
  await logActivity(user._id, 'Reset password')

  res.json({ message: 'Password updated. You can sign in now.' })
}

// PATCH /api/auth/change-password  { currentPassword, newPassword }  (protect)
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body
  const user = await User.findById(req.user._id).select('+password')

  if (typeof currentPassword !== 'string' || !currentPassword || !(await user.matchPassword(currentPassword))) {
    throw httpError(401, 'Your current password is incorrect.', { currentPassword: 'This is not your current password.' })
  }
  if (!isStrongPassword(newPassword)) {
    throw httpError(400, 'Use at least 8 characters with a letter and a number.', { newPassword: PASSWORD_RULE })
  }
  if (newPassword === currentPassword) {
    throw httpError(400, 'Choose a password you have not just used.', { newPassword: 'Must differ from the current password.' })
  }

  user.password = newPassword
  await user.save() // also sets passwordChangedAt → tokens issued before now stop working
  await logActivity(user._id, 'Changed password')

  // Send a fresh token so THIS browser stays signed in; every other session is signed out.
  res.json({ message: 'Password changed. Other devices have been signed out.', token: signToken(user) })
}

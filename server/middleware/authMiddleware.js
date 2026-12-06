import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import httpError from '../utils/httpError.js'

// protect: the request must carry a valid JWT ("Authorization: Bearer <token>").
// On success the signed-in user (without password) is available as req.user.
export async function protect(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) throw httpError(401, 'Sign in to continue.')

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET) // checks signature and expiry
  } catch {
    throw httpError(401, 'Your session has ended. Sign in again.')
  }

  const user = await User.findById(payload.id).select('+passwordChangedAt')
  if (!user) throw httpError(401, 'Your session has ended. Sign in again.')
  // A token issued before the last password change (or reset) is no longer valid.
  if (user.changedPasswordAfter(payload.iat)) throw httpError(401, 'Your password was changed. Sign in again.')
  if (user.status === 'suspended') throw httpError(403, 'This account is suspended. Contact support.')

  req.user = user
  next()
}

// authorize('admin') or authorize('traveller', 'partner'): role check AFTER protect.
// The role always comes from the database user, never from the request body.
export function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw httpError(403, 'Your account does not have access to this action.')
    }
    next()
  }
}

import jwt from 'jsonwebtoken'

/** Create a signed JWT holding only the user's id and role. */
export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

/** The response sent after login and register: { token, user }. */
export function authResponse(user) {
  return { token: signToken(user), user: user.toJSON() }
}

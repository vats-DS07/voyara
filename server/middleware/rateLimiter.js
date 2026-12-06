import rateLimit from 'express-rate-limit'

// Slows down password guessing: at most 10 failed attempts per IP address every 15 minutes.
// Successful requests are not counted, so normal sign-ins are never blocked.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Wait 15 minutes and try again.' },
})

// Stops mass account creation: at most 10 new accounts per IP address per hour.
// Failed registrations (validation errors, duplicate email) are not counted.
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  skipFailedRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many accounts created from this network. Try again in an hour.' },
})

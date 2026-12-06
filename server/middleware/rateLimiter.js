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

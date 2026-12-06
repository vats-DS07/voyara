// Builds the Express app: global middleware, routes and error handlers.
// server.js imports this and starts it.
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'

import authRoutes from './routes/authRoutes.js'
import userRoutes from './routes/userRoutes.js'
import destinationRoutes from './routes/destinationRoutes.js'
import packageRoutes from './routes/packageRoutes.js'
import tripRoutes from './routes/tripRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import reviewRoutes from './routes/reviewRoutes.js'
import savedRoutes from './routes/savedRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import partnerRoutes from './routes/partnerRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import publicRoutes from './routes/publicRoutes.js'
import { notFound, errorHandler } from './middleware/errorMiddleware.js'

const app = express()

// 0. In production the API runs behind the host's proxy (e.g. Render). Trusting one proxy hop makes req.ip the
//    visitor's real address, so the sign-in rate limiter counts each visitor separately. Off locally.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)

// 1. Security headers (helmet): no MIME sniffing, no framing, strict referrer policy, HSTS in production,
//    and a strict Content-Security-Policy. This server only ever sends JSON, never HTML pages.
app.use(helmet())

// 1b. Allow the React app (and only it) to call this API from the browser.
//    CLIENT_URL may list several addresses separated by commas (e.g. local + Vercel).
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((url) => url.trim())
app.use(cors({ origin: allowedOrigins }))

// 2. Read JSON request bodies into req.body (limit stops oversized requests).
app.use(express.json({ limit: '100kb' }))

// 3. Health check — quick way to see that the API is running.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

// 4. Feature routes. Each file groups the endpoints for one area.
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/destinations', destinationRoutes)
app.use('/api/packages', packageRoutes)
app.use('/api/trips', tripRoutes)
app.use('/api/bookings', bookingRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/saved', savedRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/partner', partnerRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api', publicRoutes) // /contact and /settings/public

// 5. Anything not matched above, then the central error handler (always last).
app.use(notFound)
app.use(errorHandler)

export default app

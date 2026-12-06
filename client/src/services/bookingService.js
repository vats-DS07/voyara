// Bookings and DEMO payments. In preview mode the rules below only
// simulate what your backend must enforce (see API_SPECIFICATION.md §8).
import { USE_MOCK, mock, http, fail, requireRole, currentUser, paginate, notify, logActivity, isPast, daysUntil } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { enrichBooking, seatsLeft, refundPercent } from '../store/selectors'

export const ACTIVE_STATUSES = ['pending_payment', 'requested', 'confirmed', 'cancellation_requested']

const REF_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const randomCode = () => Array.from({ length: 4 }, () => REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)]).join('')
const newReference = (db) => {
  let ref
  do ref = `VYR-${randomCode()}-${randomCode()}`
  while (db.bookings.some((b) => b.reference === ref))
  return ref
}

const pushStatus = (b, status, by) => {
  b.status = status
  b.statusHistory = [...(b.statusHistory || []), { status, at: new Date().toISOString(), by }]
}

const findDeparture = (pkg, id) => pkg.departures.find((d) => d.id === id)

// --- Traveller ---------------------------------------------------------

export function validateBookingInput(pkg, v) {
  const errors = {}
  const dep = pkg && findDeparture(pkg, v.departureId)
  if (!dep) errors.departureId = 'Choose a departure date.'
  else if (!dep.isOpen || isPast(dep.startDate)) errors.departureId = 'This departure is no longer open. Choose another date.'
  const n = Number(v.travellersCount)
  if (!Number.isInteger(n) || n < 1) errors.travellersCount = 'Add at least one traveller.'
  else if (pkg && n > pkg.maxGroupSize) errors.travellersCount = `This package takes up to ${pkg.maxGroupSize} travellers.`
  else if (dep && n > seatsLeft(dep)) errors.travellersCount = `Only ${seatsLeft(dep)} ${seatsLeft(dep) === 1 ? 'seat is' : 'seats are'} left on this departure.`
  const list = v.travellerDetails || []
  if (list.length !== n) errors.travellerDetails = 'Enter details for every traveller.'
  list.forEach((t, i) => {
    if (!t.fullName || t.fullName.trim().length < 2) errors[`traveller_${i}_name`] = 'Enter the full name.'
    const age = Number(t.age)
    if (t.age === '' || !Number.isInteger(age) || age < 0 || age > 120) errors[`traveller_${i}_age`] = 'Enter an age from 0 to 120.'
  })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.contact?.email || '')) errors.email = 'Enter a valid email address.'
  if (!/^\+?[\d\s-]{8,16}$/.test(v.contact?.phone || '')) errors.phone = 'Enter a phone number with 8 to 15 digits.'
  if (!v.acceptPolicy) errors.acceptPolicy = 'Accept the cancellation policy to continue.'
  return errors
}

export const createBooking = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          if (db.settings.maintenanceMode) fail(503, 'New bookings are paused by Voyara right now. Try again later.')
          const pkg = db.packages.find((p) => p._id === values.packageId && p.status === 'published')
          if (!pkg) fail(404, 'This package is not available for booking.')
          const errors = validateBookingInput(pkg, values)
          if (Object.keys(errors).length) fail(errors.travellersCount?.includes('left') ? 409 : 400, 'Check the highlighted fields.', errors)
          if (values.idempotencyKey && db.bookings.some((b) => b.traveller === user._id && b.idempotencyKey === values.idempotencyKey)) {
            fail(409, 'This booking was already submitted.')
          }
          const existing = db.bookings.find(
            (b) => b.traveller === user._id && b.package === pkg._id && b.departureId === values.departureId && ACTIVE_STATUSES.includes(b.status),
          )
          if (existing) fail(409, `You already have an active booking (${existing.reference}) for this departure.`, { existingId: existing._id })
          const dep = findDeparture(pkg, values.departureId)
          const count = Number(values.travellersCount)
          const now = new Date().toISOString()
          const booking = {
            _id: uid('b'),
            reference: newReference(db),
            traveller: user._id,
            package: pkg._id,
            partner: pkg.partner,
            departureId: dep.id,
            departureDate: dep.startDate,
            travellersCount: count,
            travellerDetails: values.travellerDetails.map((t) => ({ fullName: t.fullName.trim(), age: Number(t.age) })),
            contact: { email: values.contact.email.trim(), phone: values.contact.phone.trim() },
            pricePerPerson: pkg.pricePerPerson, // snapshot from the package, never from the browser
            totalAmount: pkg.pricePerPerson * count,
            status: 'pending_payment',
            payment: { status: 'unpaid', method: 'MOCK' },
            statusHistory: [{ status: 'pending_payment', at: now, by: user._id }],
            idempotencyKey: values.idempotencyKey,
            createdAt: now,
          }
          db.bookings.push(booking)
          logActivity(db, user._id, `Started booking ${booking.reference} for ${pkg.title}`, `/traveller/bookings/${booking._id}`)
          return booking
        }),
      400)
    : http.post('/bookings', values)

export const listMyBookings = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        const items = db.bookings
          .filter((b) => b.traveller === user._id)
          .filter((b) => !params.status || (params.status === 'active' ? ACTIVE_STATUSES.includes(b.status) : b.status === params.status))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((b) => enrichBooking(db, b))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/bookings/mine', params)

/** Any role may open a booking it is allowed to see. */
export const getBooking = (id) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = currentUser(db)
        const b = db.bookings.find((x) => x._id === id)
        const allowed = b && (user.role === 'admin' || b.traveller === user._id || b.partner === user._id)
        if (!allowed) fail(404, 'Booking not found.')
        const enriched = enrichBooking(db, b)
        const dep = db.packages.find((p) => p._id === b.package)?.departures.find((d) => d.id === b.departureId)
        const days = daysUntil(b.departureDate)
        return {
          ...enriched,
          tripId: user.role === 'traveller' ? db.trips.find((t) => t.booking === b._id && t.traveller === user._id)?._id || null : undefined,
          daysUntilDeparture: days,
          seatsLeftOnDeparture: dep ? seatsLeft(dep) : 0,
          refundPercentNow: refundPercent(enriched.packageInfo?.cancellationTiers, days),
        }
      })
    : http.get(`/bookings/${id}`)

export const cancelUnpaidBooking = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const b = db.bookings.find((x) => x._id === id && x.traveller === user._id)
          if (!b) fail(404, 'Booking not found.')
          if (b.status !== 'pending_payment') fail(409, 'Only unpaid bookings can be cancelled directly. Request a cancellation instead.')
          pushStatus(b, 'cancelled', user._id)
          logActivity(db, user._id, `Cancelled unpaid booking ${b.reference}`, `/traveller/bookings/${id}`)
          return b
        }),
      )
    : http.post(`/bookings/${id}/cancel`)

export const requestCancellation = (id, reason) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const b = db.bookings.find((x) => x._id === id && x.traveller === user._id)
          if (!b) fail(404, 'Booking not found.')
          if (!['requested', 'confirmed'].includes(b.status)) fail(409, 'This booking cannot be cancelled in its current status.')
          if (isPast(b.departureDate)) fail(409, 'The trip has already started.')
          if (!reason || reason.trim().length < 10) fail(400, 'Tell the partner why, in at least 10 characters.', { reason: 'Enter at least 10 characters.' })
          const pkg = db.packages.find((p) => p._id === b.package)
          const pct = refundPercent(pkg?.cancellationTiers, daysUntil(b.departureDate))
          b.cancellation = { requestedAt: new Date().toISOString(), reason: reason.trim(), refundPercent: pct }
          pushStatus(b, 'cancellation_requested', user._id)
          notify(db, b.partner, 'cancellation_requested', 'Cancellation requested', `${user.name} asked to cancel ${pkg?.title} (${b.reference}).`, `/partner/bookings/${b._id}`)
          logActivity(db, user._id, `Requested cancellation of ${b.reference}`, `/traveller/bookings/${id}`)
          return b
        }),
      )
    : http.post(`/bookings/${id}/cancel-request`, { reason })

// --- DEMO payment -------------------------------------------------------

export const payMock = (bookingId, outcome) =>
  USE_MOCK
    ? mock(() => {
        if (outcome === 'failure') fail(402, 'Demo payment declined. No money was taken. Try again or choose “Simulate successful payment”.')
        return commit((db) => {
          const user = requireRole(['traveller'], db)
          const b = db.bookings.find((x) => x._id === bookingId && x.traveller === user._id)
          if (!b) fail(404, 'Booking not found.')
          if (b.status !== 'pending_payment') fail(409, 'This booking has already been paid or closed.')
          const pkg = db.packages.find((p) => p._id === b.package)
          const dep = pkg && findDeparture(pkg, b.departureId)
          if (!dep || !dep.isOpen || isPast(dep.startDate)) fail(409, 'This departure has closed. Cancel this booking and choose another date.')
          if (seatsLeft(dep) < b.travellersCount) fail(409, `Only ${seatsLeft(dep)} seats are left now. Cancel this booking and book fewer travellers.`)
          dep.seatsBooked += b.travellersCount // the real API must do this as one atomic update
          b.payment = { status: 'paid', method: 'MOCK', transactionId: `MOCK-${Date.now().toString(36).toUpperCase()}`, paidAt: new Date().toISOString() }
          pushStatus(b, 'requested', user._id)
          notify(db, b.partner, 'booking_requested', 'New booking request', `${user.name} requested ${pkg.title} for ${b.travellersCount} travellers.`, `/partner/bookings/${b._id}`)
          notify(db, user._id, 'booking_requested', 'Booking request sent', `${pkg.title} — waiting for the partner to confirm.`, `/traveller/bookings/${b._id}`)
          logActivity(db, user._id, `Paid (demo) for ${b.reference}`, `/traveller/bookings/${b._id}`)
          return b
        })
      }, 900)
    : http.post('/payments/mock', { bookingId, outcome })

export const listPaymentHistory = () =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        return db.bookings
          .filter((b) => b.traveller === user._id && b.payment?.status !== 'unpaid')
          .map((b) => enrichBooking(db, b))
          .sort((a, b) => (b.payment.paidAt || '').localeCompare(a.payment.paidAt || ''))
      })
    : http.get('/payments/history')

// --- Partner -----------------------------------------------------------

export const listPartnerBookings = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['partner'])
        const term = (params.q || '').trim().toLowerCase()
        const items = db.bookings
          .filter((b) => b.partner === user._id && b.status !== 'pending_payment')
          .filter((b) => !params.status || b.status === params.status)
          .filter((b) => !params.packageId || b.package === params.packageId)
          .map((b) => enrichBooking(db, b))
          .filter((b) => !term || `${b.reference} ${b.travellerInfo?.name} ${b.packageInfo?.title}`.toLowerCase().includes(term))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/partner/bookings', params)

const partnerBooking = (db, user, id) => {
  const b = db.bookings.find((x) => x._id === id && x.partner === user._id)
  if (!b) fail(404, 'Booking not found.')
  return b
}
const releaseSeats = (db, b) => {
  const dep = db.packages.find((p) => p._id === b.package)?.departures.find((d) => d.id === b.departureId)
  if (dep) dep.seatsBooked = Math.max(0, dep.seatsBooked - b.travellersCount)
}

export const confirmBooking = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const b = partnerBooking(db, user, id)
          if (b.status !== 'requested') fail(409, 'Only requested bookings can be confirmed.')
          pushStatus(b, 'confirmed', user._id)
          const pkg = db.packages.find((p) => p._id === b.package)
          notify(db, b.traveller, 'booking_confirmed', 'Booking confirmed', `${pkg?.title} (${b.reference}) is confirmed.`, `/traveller/bookings/${b._id}`)
          logActivity(db, user._id, `Confirmed ${b.reference}`, `/partner/bookings/${id}`)
          return b
        }),
      )
    : http.patch(`/partner/bookings/${id}/confirm`)

export const rejectBooking = (id, partnerNote) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const b = partnerBooking(db, user, id)
          if (b.status !== 'requested') fail(409, 'Only requested bookings can be rejected.')
          if (!partnerNote || partnerNote.trim().length < 10) fail(400, 'Explain the reason in at least 10 characters.', { partnerNote: 'Enter at least 10 characters.' })
          b.partnerNote = partnerNote.trim()
          releaseSeats(db, b)
          b.payment = { ...b.payment, status: 'refunded', refundAmount: b.totalAmount }
          pushStatus(b, 'rejected', user._id)
          const pkg = db.packages.find((p) => p._id === b.package)
          notify(db, b.traveller, 'booking_rejected', 'Booking not accepted', `${pkg?.title} (${b.reference}) was declined. The demo payment was refunded in full.`, `/traveller/bookings/${b._id}`)
          logActivity(db, user._id, `Rejected ${b.reference}`, `/partner/bookings/${id}`)
          return b
        }),
      )
    : http.patch(`/partner/bookings/${id}/reject`, { partnerNote })

export const decideCancellation = (id, approve) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const b = partnerBooking(db, user, id)
          if (b.status !== 'cancellation_requested') fail(409, 'There is no pending cancellation request.')
          const pkg = db.packages.find((p) => p._id === b.package)
          if (approve) {
            const pct = b.cancellation?.refundPercent ?? 0
            releaseSeats(db, b)
            const refund = Math.round((b.totalAmount * pct) / 100)
            b.payment = { ...b.payment, status: pct === 100 ? 'refunded' : pct > 0 ? 'partially_refunded' : 'paid', refundAmount: refund }
            b.cancellation = { ...b.cancellation, decidedAt: new Date().toISOString(), approved: true }
            pushStatus(b, 'cancelled', user._id)
            notify(db, b.traveller, 'booking_cancelled', 'Cancellation approved', `${pkg?.title} (${b.reference}) is cancelled. Demo refund: ${pct}%.`, `/traveller/bookings/${b._id}`)
          } else {
            b.cancellation = { ...b.cancellation, decidedAt: new Date().toISOString(), approved: false }
            pushStatus(b, 'confirmed', user._id)
            notify(db, b.traveller, 'system', 'Cancellation declined', `Your request to cancel ${b.reference} was declined. The booking stays confirmed.`, `/traveller/bookings/${b._id}`)
          }
          logActivity(db, user._id, `${approve ? 'Approved' : 'Declined'} cancellation of ${b.reference}`, `/partner/bookings/${id}`)
          return b
        }),
      )
    : http.patch(`/partner/bookings/${id}/cancellation`, { approve })

// --- Admin -------------------------------------------------------------

export const listAllBookings = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const term = (params.q || '').trim().toLowerCase()
        const items = db.bookings
          .filter((b) => !params.status || b.status === params.status)
          .map((b) => enrichBooking(db, b))
          .filter((b) => !term || `${b.reference} ${b.travellerInfo?.name} ${b.packageInfo?.title} ${b.partnerInfo?.name}`.toLowerCase().includes(term))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/admin/bookings', params)

// Transitions an admin may apply (mirrors the status machine in DATABASE_DESIGN.md).
export const ADMIN_TRANSITIONS = {
  pending_payment: ['cancelled'],
  requested: ['confirmed', 'rejected'],
  confirmed: ['completed', 'cancelled'],
  cancellation_requested: ['cancelled', 'confirmed'],
  rejected: [],
  cancelled: [],
  completed: [],
}

export const adminSetBookingStatus = (id, status, note) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['admin'], db)
          const b = db.bookings.find((x) => x._id === id)
          if (!b) fail(404, 'Booking not found.')
          if (!ADMIN_TRANSITIONS[b.status].includes(status)) fail(409, `A ${b.status.replace('_', ' ')} booking cannot become ${status}.`)
          if (status === 'completed' && !isPast(b.departureDate)) fail(409, 'A booking can be completed only after its departure date.')
          if (!note || note.trim().length < 5) fail(400, 'Add a short note (at least 5 characters) for the audit trail.', { note: 'Enter at least 5 characters.' })
          const holdsSeats = ['requested', 'confirmed', 'cancellation_requested'].includes(b.status)
          if (holdsSeats && ['cancelled', 'rejected'].includes(status)) {
            releaseSeats(db, b)
            if (b.payment?.status === 'paid') b.payment = { ...b.payment, status: 'refunded', refundAmount: b.totalAmount }
          }
          b.adminNote = note.trim()
          pushStatus(b, status, user._id)
          notify(db, b.traveller, 'system', 'Booking updated by Voyara', `${b.reference} is now ${status.replace('_', ' ')}. Note: ${note.trim()}`, `/traveller/bookings/${b._id}`)
          logActivity(db, user._id, `Set ${b.reference} to ${status}`, `/admin/bookings`)
          return b
        }),
      )
    : http.patch(`/admin/bookings/${id}/status`, { status, note })

export const completePastBookings = () =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['admin'], db)
          const due = db.bookings.filter((b) => b.status === 'confirmed' && isPast(b.departureDate))
          due.forEach((b) => {
            pushStatus(b, 'completed', user._id)
            notify(db, b.traveller, 'system', 'How was your trip?', `${b.reference} is complete. You can now leave a review.`, `/traveller/reviews`)
          })
          return { count: due.length }
        }),
      )
    : http.post('/admin/bookings/complete-past')

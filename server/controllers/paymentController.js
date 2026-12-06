// DEMO PAYMENT ONLY. No card number, CVV or bank detail is ever received, stored or logged.
// The traveller chooses "simulate success" or "simulate failure"; on success seats are reserved.
import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import Package from '../models/Package.js'
import httpError from '../utils/httpError.js'
import { notify, logActivity } from '../utils/notify.js'
import { BOOKING_POPULATE, presentBookings } from '../utils/presenters.js'
import { isPast } from '../utils/dates.js'

// A payment lock older than this is treated as abandoned (e.g. the server restarted mid-payment).
const LOCK_TIMEOUT_MS = 60 * 1000

// POST /api/payments/mock  { bookingId, outcome: 'success' | 'failure' }
//
// How double payments are prevented (three steps, each one atomic in MongoDB):
//   1. CLAIM the booking: one update sets paymentLockedAt, but only if the booking is still
//      pending_payment and not already locked. A second simultaneous request finds no match → 409.
//   2. RESERVE seats with one conditional $inc on the departure (no overbooking between travellers).
//   3. COMPLETE: one update moves the booking to "requested", only if it still holds our lock and is
//      still pending_payment. If any step after 1 fails, the seats are given back and the lock removed.
export async function payMock(req, res) {
  const { bookingId, outcome } = req.body
  if (!mongoose.isValidObjectId(bookingId)) throw httpError(404, 'Booking not found.')
  if (!['success', 'failure'].includes(outcome)) {
    throw httpError(400, 'Choose a demo payment outcome.', { outcome: 'Use "success" or "failure".' })
  }

  const booking = await Booking.findOne({ _id: bookingId, traveller: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')
  if (booking.status !== 'pending_payment') throw httpError(409, 'This booking has already been paid or closed.')

  if (outcome === 'failure') {
    // Nothing changes: the booking stays unpaid so the traveller can try again.
    throw httpError(402, 'Demo payment declined. No money was taken. Try again or choose “Simulate successful payment”.')
  }

  // Step 1 — claim the booking for this request only.
  const lockTime = new Date()
  const claimed = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      traveller: req.user._id,
      status: 'pending_payment',
      $or: [{ paymentLockedAt: null }, { paymentLockedAt: { $lt: new Date(lockTime.getTime() - LOCK_TIMEOUT_MS) } }],
    },
    { $set: { paymentLockedAt: lockTime } },
    { returnDocument: 'after' },
  )
  if (!claimed) throw httpError(409, 'This booking is already being paid. Wait a moment and refresh.')

  const releaseLock = () => Booking.updateOne({ _id: claimed._id, paymentLockedAt: lockTime }, { $unset: { paymentLockedAt: 1 } })

  const pkg = await Package.findById(claimed.package)
  const dep = pkg?.departures.id(claimed.departureId)
  if (!dep || !dep.isOpen || isPast(dep.startDate)) {
    await releaseLock()
    throw httpError(409, 'This departure has closed. Cancel this booking and choose another date.')
  }

  // Step 2 — reserve the seats in ONE atomic update. MongoDB only applies the $inc if, at that exact
  // moment, the departure is open and seatsBooked is still low enough for this group.
  // Two travellers paying for the last seat at the same time cannot both succeed.
  const seats = claimed.travellersCount
  const reserved = await Package.updateOne(
    {
      _id: claimed.package,
      departures: {
        $elemMatch: { _id: claimed.departureId, isOpen: true, seatsTotal: dep.seatsTotal, seatsBooked: { $lte: dep.seatsTotal - seats } },
      },
    },
    { $inc: { 'departures.$.seatsBooked': seats } },
  )
  if (reserved.modifiedCount !== 1) {
    await releaseLock()
    const left = Math.max(0, dep.seatsTotal - dep.seatsBooked)
    throw httpError(409, `Only ${left} seats are left now. Cancel this booking and book fewer travellers.`)
  }

  // Step 3 — mark the booking paid, only if it still holds our lock and nothing else changed it.
  const now = new Date()
  const payment = { status: 'paid', method: 'MOCK', transactionId: `MOCK-${now.getTime().toString(36).toUpperCase()}`, paidAt: now }
  let completed = null
  try {
    completed = await Booking.findOneAndUpdate(
      { _id: claimed._id, status: 'pending_payment', paymentLockedAt: lockTime },
      {
        $set: { status: 'requested', payment },
        $push: { statusHistory: { status: 'requested', at: now, by: req.user._id } },
        $unset: { paymentLockedAt: 1 },
      },
      { returnDocument: 'after' },
    )
  } finally {
    if (!completed) {
      // Rollback: give the seats back so nothing is held by a booking that was not paid.
      await Package.updateOne(
        { _id: claimed.package, 'departures._id': claimed.departureId },
        { $inc: { 'departures.$.seatsBooked': -seats } },
      )
      await releaseLock()
    }
  }
  if (!completed) throw httpError(409, 'This booking changed while it was being paid (for example it was cancelled). No seats were taken.')

  await notify(completed.partner, 'booking_requested', 'New booking request', `${req.user.name} requested ${pkg.title} for ${seats} travellers.`, `/partner/bookings/${completed._id}`)
  await notify(req.user._id, 'booking_requested', 'Booking request sent', `${pkg.title} — waiting for the partner to confirm.`, `/traveller/bookings/${completed._id}`)
  await logActivity(req.user._id, `Paid (demo) for ${completed.reference}`, `/traveller/bookings/${completed._id}`)

  res.json({ data: completed })
}

// GET /api/payments/history — own bookings that have a (demo) payment, newest first
export async function paymentHistory(req, res) {
  const bookings = await Booking.find({ traveller: req.user._id, 'payment.status': { $ne: 'unpaid' } })
    .sort({ 'payment.paidAt': -1 })
    .populate(BOOKING_POPULATE)
  res.json({ data: await presentBookings(bookings) })
}

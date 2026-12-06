// DEMO PAYMENT ONLY. No card number, CVV or bank detail is ever received, stored or logged.
// The traveller chooses "simulate success" or "simulate failure"; on success seats are reserved.
import Booking from '../models/Booking.js'
import Package from '../models/Package.js'
import httpError from '../utils/httpError.js'
import { notify, logActivity } from '../utils/notify.js'
import { BOOKING_POPULATE, presentBookings } from '../utils/presenters.js'
import { isPast } from '../utils/dates.js'

// POST /api/payments/mock  { bookingId, outcome: 'success' | 'failure' }
export async function payMock(req, res) {
  const { bookingId, outcome } = req.body
  const booking = await Booking.findOne({ _id: bookingId, traveller: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')
  if (booking.status !== 'pending_payment') throw httpError(409, 'This booking has already been paid or closed.')

  if (outcome === 'failure') {
    // Nothing changes: the booking stays unpaid so the traveller can try again.
    throw httpError(402, 'Demo payment declined. No money was taken. Try again or choose “Simulate successful payment”.')
  }

  const pkg = await Package.findById(booking.package)
  const dep = pkg?.departures.id(booking.departureId)
  if (!dep || !dep.isOpen || isPast(dep.startDate)) {
    throw httpError(409, 'This departure has closed. Cancel this booking and choose another date.')
  }

  // Reserve the seats in ONE atomic update. MongoDB only applies the $inc if, at that exact
  // moment, the departure is open and seatsBooked is still low enough for this group.
  // Two travellers paying for the last seat at the same time cannot both succeed:
  // after the first $inc, the second update's condition no longer matches.
  const result = await Package.updateOne(
    {
      _id: booking.package,
      departures: {
        $elemMatch: {
          _id: booking.departureId,
          isOpen: true,
          seatsTotal: dep.seatsTotal,
          seatsBooked: { $lte: dep.seatsTotal - booking.travellersCount },
        },
      },
    },
    { $inc: { 'departures.$.seatsBooked': booking.travellersCount } },
  )
  if (result.modifiedCount !== 1) {
    const left = Math.max(0, dep.seatsTotal - dep.seatsBooked)
    throw httpError(409, `Only ${left} seats are left now. Cancel this booking and book fewer travellers.`)
  }

  booking.payment = {
    status: 'paid',
    method: 'MOCK',
    transactionId: `MOCK-${Date.now().toString(36).toUpperCase()}`,
    paidAt: new Date(),
  }
  booking.setStatus('requested', req.user._id)
  await booking.save()

  await notify(booking.partner, 'booking_requested', 'New booking request', `${req.user.name} requested ${pkg.title} for ${booking.travellersCount} travellers.`, `/partner/bookings/${booking._id}`)
  await notify(req.user._id, 'booking_requested', 'Booking request sent', `${pkg.title} — waiting for the partner to confirm.`, `/traveller/bookings/${booking._id}`)
  await logActivity(req.user._id, `Paid (demo) for ${booking.reference}`, `/traveller/bookings/${booking._id}`)

  res.json({ data: booking })
}

// GET /api/payments/history — own bookings that have a (demo) payment, newest first
export async function paymentHistory(req, res) {
  const bookings = await Booking.find({ traveller: req.user._id, 'payment.status': { $ne: 'unpaid' } })
    .sort({ 'payment.paidAt': -1 })
    .populate(BOOKING_POPULATE)
  res.json({ data: await presentBookings(bookings) })
}

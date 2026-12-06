// Bookings for all three roles.
//   Traveller: create, list own, cancel unpaid, request cancellation.
//   Partner:   bookings on own packages — confirm, reject, decide cancellations.
//   Admin:     all bookings, status changes that follow the status machine.
import mongoose from 'mongoose'
import Booking from '../models/Booking.js'
import Package from '../models/Package.js'
import Settings from '../models/Settings.js'
import httpError from '../utils/httpError.js'
import generateReference from '../utils/reference.js'
import { notify, logActivity } from '../utils/notify.js'
import { refundPercent } from '../utils/ratings.js'
import { getPaging, sendList, searchRegex } from '../utils/pagination.js'
import { BOOKING_POPULATE, presentBookings, presentBookingDetail, seatsLeft } from '../utils/presenters.js'
import { isPast, daysUntil, todayISO } from '../utils/dates.js'
import { ACTIVE_BOOKING_STATUSES, SEAT_HOLDING_STATUSES, ADMIN_TRANSITIONS } from '../utils/constants.js'
import { text, lengthOf, isEmail, isPhone, isIntBetween } from '../utils/validators.js'

/** Give seats back to the departure (one atomic update; never below zero). */
export async function releaseSeats(booking) {
  await Package.updateOne(
    { _id: booking.package, departures: { $elemMatch: { _id: booking.departureId, seatsBooked: { $gte: booking.travellersCount } } } },
    { $inc: { 'departures.$.seatsBooked': -booking.travellersCount } },
  )
}

/** Load bookings for a list response, with package/traveller/partner info. */
async function listResponse(res, filter, query, extraMatch) {
  const { page, limit, skip } = getPaging(query, 10)
  let bookings
  let total
  if (extraMatch) {
    // Text search needs the populated names, so it is filtered after loading.
    const all = await Booking.find(filter).sort({ createdAt: -1 }).populate(BOOKING_POPULATE)
    const matching = all.filter(extraMatch)
    total = matching.length
    bookings = matching.slice(skip, skip + limit)
  } else {
    ;[bookings, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(BOOKING_POPULATE),
      Booking.countDocuments(filter),
    ])
  }
  sendList(res, await presentBookings(bookings), { page, limit, total })
}

// --- Traveller ----------------------------------------------------------------------

/** All booking checks from API_SPECIFICATION §8. Error keys match the checkout form. */
function validateBooking(pkg, dep, v) {
  const errors = {}
  if (!dep) errors.departureId = 'Choose a departure date.'
  else if (!dep.isOpen || isPast(dep.startDate)) errors.departureId = 'This departure is no longer open. Choose another date.'

  const count = Number(v.travellersCount)
  if (!isIntBetween(v.travellersCount, 1, 50)) errors.travellersCount = 'Add at least one traveller.'
  else if (count > pkg.maxGroupSize) errors.travellersCount = `This package takes up to ${pkg.maxGroupSize} travellers.`
  else if (dep && count > seatsLeft(dep)) {
    const left = seatsLeft(dep)
    errors.travellersCount = `Only ${left} ${left === 1 ? 'seat is' : 'seats are'} left on this departure.`
  }

  const people = Array.isArray(v.travellerDetails) ? v.travellerDetails : []
  if (people.length !== count) errors.travellerDetails = 'Enter details for every traveller.'
  people.forEach((person, i) => {
    if (lengthOf(person?.fullName) < 2) errors[`traveller_${i}_name`] = 'Enter the full name.'
    if (!isIntBetween(person?.age, 0, 120)) errors[`traveller_${i}_age`] = 'Enter an age from 0 to 120.'
  })

  if (!isEmail(v.contact?.email)) errors.email = 'Enter a valid email address.'
  if (!isPhone(v.contact?.phone)) errors.phone = 'Enter a phone number with 8 to 15 digits.'
  if (v.acceptPolicy !== true) errors.acceptPolicy = 'Accept the cancellation policy to continue.'
  return errors
}

// POST /api/bookings — creates a booking waiting for (demo) payment. No seats are taken yet.
export async function createBooking(req, res) {
  const settings = await Settings.getSingleton()
  if (settings.maintenanceMode) throw httpError(503, 'New bookings are paused by Voyara right now. Try again later.')

  const pkg = mongoose.isValidObjectId(req.body.packageId) ? await Package.findOne({ _id: req.body.packageId, status: 'published' }) : null
  if (!pkg) throw httpError(404, 'This package is not available for booking.')
  const dep = mongoose.isValidObjectId(req.body.departureId) ? pkg.departures.id(req.body.departureId) : null

  const errors = validateBooking(pkg, dep, req.body)
  if (Object.keys(errors).length) {
    const notEnoughSeats = errors.travellersCount?.includes('left')
    throw httpError(notEnoughSeats ? 409 : 400, notEnoughSeats ? errors.travellersCount : 'Check the highlighted fields.', errors)
  }

  // The same checkout submitted twice (double click, retry) → one booking only.
  const key = typeof req.body.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined
  if (key && (await Booking.exists({ traveller: req.user._id, idempotencyKey: key }))) {
    throw httpError(409, 'This booking was already submitted.')
  }

  // One active booking per traveller per departure.
  const existing = await Booking.findOne({
    traveller: req.user._id,
    package: pkg._id,
    departureId: dep._id,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  })
  if (existing) {
    throw httpError(409, `You already have an active booking (${existing.reference}) for this departure.`, { existingId: existing._id })
  }

  const count = Number(req.body.travellersCount)
  const booking = await Booking.create({
    reference: await generateReference(Booking),
    traveller: req.user._id,
    package: pkg._id,
    partner: pkg.partner,
    departureId: dep._id,
    departureDate: dep.startDate,
    travellersCount: count,
    travellerDetails: req.body.travellerDetails.map((p) => ({ fullName: text(p.fullName), age: Number(p.age) })),
    contact: { email: text(req.body.contact.email).toLowerCase(), phone: text(req.body.contact.phone) },
    pricePerPerson: pkg.pricePerPerson, // read from the database, never from the browser
    totalAmount: pkg.pricePerPerson * count,
    status: 'pending_payment',
    payment: { status: 'unpaid', method: 'MOCK' },
    statusHistory: [{ status: 'pending_payment', at: new Date(), by: req.user._id }],
    idempotencyKey: key,
  })

  await logActivity(req.user._id, `Started booking ${booking.reference} for ${pkg.title}`, `/traveller/bookings/${booking._id}`)
  res.status(201).json({ data: booking })
}

// GET /api/bookings/mine?status=active|<status>&page=
export async function listMyBookings(req, res) {
  const filter = { traveller: req.user._id }
  if (req.query.status === 'active') filter.status = { $in: ACTIVE_BOOKING_STATUSES }
  else if (req.query.status) filter.status = req.query.status
  await listResponse(res, filter, req.query)
}

// GET /api/bookings/:id — travellers see their own, partners bookings on their packages, admins all.
export async function getBooking(req, res) {
  const { role, _id } = req.user
  const filter = { _id: req.params.id }
  if (role === 'traveller') filter.traveller = _id
  if (role === 'partner') filter.partner = _id

  const booking = await Booking.findOne(filter).populate(BOOKING_POPULATE)
  if (!booking) throw httpError(404, 'Booking not found.') // also when it is someone else's
  res.json({ data: await presentBookingDetail(booking, req.user) })
}

// POST /api/bookings/:id/cancel — cancel a booking that has not been paid yet
export async function cancelUnpaidBooking(req, res) {
  const booking = await Booking.findOne({ _id: req.params.id, traveller: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')
  if (booking.status !== 'pending_payment') {
    throw httpError(409, 'Only unpaid bookings can be cancelled directly. Request a cancellation instead.')
  }
  booking.setStatus('cancelled', req.user._id)
  await booking.save()
  await logActivity(req.user._id, `Cancelled unpaid booking ${booking.reference}`, `/traveller/bookings/${booking._id}`)
  res.json({ data: booking })
}

// POST /api/bookings/:id/cancel-request  { reason } — the partner then approves or declines
export async function requestCancellation(req, res) {
  const booking = await Booking.findOne({ _id: req.params.id, traveller: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')
  if (!['requested', 'confirmed'].includes(booking.status)) throw httpError(409, 'This booking cannot be cancelled in its current status.')
  if (isPast(booking.departureDate)) throw httpError(409, 'The trip has already started.')
  if (lengthOf(req.body.reason) < 10) {
    throw httpError(400, 'Tell the partner why, in at least 10 characters.', { reason: 'Enter at least 10 characters.' })
  }

  const pkg = await Package.findById(booking.package).select('title cancellationTiers')
  const percent = refundPercent(pkg?.cancellationTiers, daysUntil(booking.departureDate))
  booking.cancellation = { requestedAt: new Date(), reason: text(req.body.reason), refundPercent: percent }
  booking.setStatus('cancellation_requested', req.user._id)
  await booking.save()

  await notify(booking.partner, 'cancellation_requested', 'Cancellation requested', `${req.user.name} asked to cancel ${pkg?.title} (${booking.reference}).`, `/partner/bookings/${booking._id}`)
  await logActivity(req.user._id, `Requested cancellation of ${booking.reference}`, `/traveller/bookings/${booking._id}`)
  res.json({ data: booking })
}

// --- Partner ---------------------------------------------------------------------------

/** A booking on one of the signed-in partner's packages, or 404. */
async function findPartnerBooking(req) {
  const booking = await Booking.findOne({ _id: req.params.id, partner: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')
  return booking
}

const packageTitle = async (booking) => (await Package.findById(booking.package).select('title'))?.title || 'Your package'

/** Build a search filter on reference, traveller name or package title (applied after populate). */
function textMatcher(q, fields) {
  const term = searchRegex(q)
  if (!term) return null
  return (b) => term.test(fields(b).filter(Boolean).join(' '))
}

// GET /api/partner/bookings?status=&packageId=&q=&page= — unpaid bookings are not shown to partners
export async function listPartnerBookings(req, res) {
  const filter = { partner: req.user._id, status: { $ne: 'pending_payment' } }
  if (req.query.status && req.query.status !== 'pending_payment') filter.status = req.query.status
  if (req.query.packageId) filter.package = req.query.packageId
  if (req.query.from || req.query.to) {
    filter.departureDate = {}
    if (req.query.from) filter.departureDate.$gte = req.query.from
    if (req.query.to) filter.departureDate.$lte = req.query.to
  }
  const match = textMatcher(req.query.q, (b) => [b.reference, b.traveller?.name, b.package?.title])
  await listResponse(res, filter, req.query, match)
}

// GET /api/partner/bookings/:id
export async function getPartnerBooking(req, res) {
  const booking = await Booking.findOne({ _id: req.params.id, partner: req.user._id }).populate(BOOKING_POPULATE)
  if (!booking) throw httpError(404, 'Booking not found.')
  res.json({ data: await presentBookingDetail(booking, req.user) })
}

// PATCH /api/partner/bookings/:id/confirm — requested → confirmed
export async function confirmBooking(req, res) {
  const booking = await findPartnerBooking(req)
  if (booking.status !== 'requested') throw httpError(409, 'Only requested bookings can be confirmed.')
  booking.setStatus('confirmed', req.user._id)
  await booking.save()

  await notify(booking.traveller, 'booking_confirmed', 'Booking confirmed', `${await packageTitle(booking)} (${booking.reference}) is confirmed.`, `/traveller/bookings/${booking._id}`)
  await logActivity(req.user._id, `Confirmed ${booking.reference}`, `/partner/bookings/${booking._id}`)
  res.json({ data: booking })
}

// PATCH /api/partner/bookings/:id/reject  { partnerNote } — requested → rejected, seats released, demo refund 100%
export async function rejectBooking(req, res) {
  const booking = await findPartnerBooking(req)
  if (booking.status !== 'requested') throw httpError(409, 'Only requested bookings can be rejected.')
  if (lengthOf(req.body.partnerNote) < 10) {
    throw httpError(400, 'Explain the reason in at least 10 characters.', { partnerNote: 'Enter at least 10 characters.' })
  }

  await releaseSeats(booking)
  booking.partnerNote = text(req.body.partnerNote)
  booking.payment.status = 'refunded'
  booking.payment.refundAmount = booking.totalAmount
  booking.setStatus('rejected', req.user._id)
  await booking.save()

  await notify(booking.traveller, 'booking_rejected', 'Booking not accepted', `${await packageTitle(booking)} (${booking.reference}) was declined. The demo payment was refunded in full.`, `/traveller/bookings/${booking._id}`)
  await logActivity(req.user._id, `Rejected ${booking.reference}`, `/partner/bookings/${booking._id}`)
  res.json({ data: booking })
}

// PATCH /api/partner/bookings/:id/cancellation  { approve: true|false }
export async function decideCancellation(req, res) {
  const booking = await findPartnerBooking(req)
  if (booking.status !== 'cancellation_requested') throw httpError(409, 'There is no pending cancellation request.')
  const title = await packageTitle(booking)

  if (req.body.approve === true) {
    const percent = booking.cancellation?.refundPercent ?? 0
    await releaseSeats(booking)
    booking.payment.refundAmount = Math.round((booking.totalAmount * percent) / 100)
    booking.payment.status = percent === 100 ? 'refunded' : percent > 0 ? 'partially_refunded' : 'paid'
    booking.cancellation.decidedAt = new Date()
    booking.cancellation.approved = true
    booking.setStatus('cancelled', req.user._id)
    await booking.save()
    await notify(booking.traveller, 'booking_cancelled', 'Cancellation approved', `${title} (${booking.reference}) is cancelled. Demo refund: ${percent}%.`, `/traveller/bookings/${booking._id}`)
  } else {
    booking.cancellation.decidedAt = new Date()
    booking.cancellation.approved = false
    booking.setStatus('confirmed', req.user._id)
    await booking.save()
    await notify(booking.traveller, 'system', 'Cancellation declined', `Your request to cancel ${booking.reference} was declined. The booking stays confirmed.`, `/traveller/bookings/${booking._id}`)
  }

  await logActivity(req.user._id, `${req.body.approve === true ? 'Approved' : 'Declined'} cancellation of ${booking.reference}`, `/partner/bookings/${booking._id}`)
  res.json({ data: booking })
}

// --- Admin ---------------------------------------------------------------------------

// GET /api/admin/bookings?status=&partner=&traveller=&from=&to=&q=&page=
export async function listAllBookings(req, res) {
  const filter = {}
  if (req.query.status) filter.status = req.query.status
  if (req.query.partner) filter.partner = req.query.partner
  if (req.query.traveller) filter.traveller = req.query.traveller
  if (req.query.from || req.query.to) {
    filter.departureDate = {}
    if (req.query.from) filter.departureDate.$gte = req.query.from
    if (req.query.to) filter.departureDate.$lte = req.query.to
  }
  const match = textMatcher(req.query.q, (b) => [
    b.reference,
    b.traveller?.name,
    b.package?.title,
    b.partner?.partnerProfile?.businessName || b.partner?.name,
  ])
  await listResponse(res, filter, req.query, match)
}

// PATCH /api/admin/bookings/:id/status  { status, note }
export async function adminSetBookingStatus(req, res) {
  const { status, note } = req.body
  const booking = await Booking.findById(req.params.id)
  if (!booking) throw httpError(404, 'Booking not found.')

  if (!(ADMIN_TRANSITIONS[booking.status] || []).includes(status)) {
    throw httpError(409, `A ${booking.status.replace('_', ' ')} booking cannot become ${status}.`)
  }
  if (status === 'completed' && !isPast(booking.departureDate)) throw httpError(409, 'A booking can be completed only after its departure date.')
  if (lengthOf(note) < 5) throw httpError(400, 'Add a short note (at least 5 characters) for the audit trail.', { note: 'Enter at least 5 characters.' })

  const heldSeats = SEAT_HOLDING_STATUSES.includes(booking.status)
  if (heldSeats && ['cancelled', 'rejected'].includes(status)) {
    await releaseSeats(booking)
    if (booking.payment.status === 'paid') {
      booking.payment.status = 'refunded'
      booking.payment.refundAmount = booking.totalAmount
    }
  }
  booking.adminNote = text(note)
  booking.setStatus(status, req.user._id)
  await booking.save()

  await notify(booking.traveller, 'system', 'Booking updated by Voyara', `${booking.reference} is now ${status.replace('_', ' ')}. Note: ${text(note)}`, `/traveller/bookings/${booking._id}`)
  await logActivity(req.user._id, `Set ${booking.reference} to ${status}`, '/admin/bookings')
  res.json({ data: booking })
}

// POST /api/admin/bookings/complete-past — confirmed bookings whose departure date has passed → completed
export async function completePastBookings(req, res) {
  const due = await Booking.find({ status: 'confirmed', departureDate: { $lt: todayISO() } })
  for (const booking of due) {
    booking.setStatus('completed', req.user._id)
    await booking.save()
    await notify(booking.traveller, 'system', 'How was your trip?', `${booking.reference} is complete. You can now leave a review.`, '/traveller/reviews')
  }
  res.json({ data: { count: due.length }, message: `${due.length} bookings marked completed.` })
}


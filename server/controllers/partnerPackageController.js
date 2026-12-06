// Travel partner: their own packages and departures (availability).
// Every query includes `partner: req.user._id`, so a partner can never see or edit another partner's package.
import Package from '../models/Package.js'
import Destination from '../models/Destination.js'
import Booking from '../models/Booking.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { notifyAdmins, logActivity } from '../utils/notify.js'
import slugify from '../utils/slugify.js'
import { getPaging, sendList, searchRegex } from '../utils/pagination.js'
import { PACKAGE_POPULATE, presentPackage } from '../utils/presenters.js'
import { isPast, todayISO } from '../utils/dates.js'
import { CATEGORIES, SEAT_HOLDING_STATUSES } from '../utils/constants.js'
import { text, lengthOf, cleanList, isDateOnly, isIntBetween } from '../utils/validators.js'

/** Find a package that belongs to the signed-in partner, or 404. */
async function findOwnPackage(req, id = req.params.id) {
  const pkg = await Package.findOne({ _id: id, partner: req.user._id })
  if (!pkg) throw httpError(404, 'Package not found.')
  return pkg
}

/** Check the package form. Returns the destination it points at. Error keys match the React form. */
async function validatePackage(v) {
  const errors = {}
  if (lengthOf(v.title) < 3 || lengthOf(v.title) > 100) errors.title = 'Title must be 3 to 100 characters.'
  const destination = v.destinationSlug ? await Destination.findOne({ slug: v.destinationSlug }) : null
  if (!destination) errors.destinationSlug = 'Choose a destination.'
  if (!CATEGORIES.includes(v.category)) errors.category = 'Choose a trip type.'
  if (lengthOf(v.summary) < 20 || lengthOf(v.summary) > 300) errors.summary = 'Summary must be 20 to 300 characters.'
  const days = Number(v.durationDays)
  if (!isIntBetween(v.durationDays, 1, 30)) errors.durationDays = 'Enter 1 to 30 days.'
  if (!Number.isInteger(Number(v.pricePerPerson)) || Number(v.pricePerPerson) < 1000) errors.pricePerPerson = 'Enter a whole-rupee price of at least ₹1,000.'
  if (!isIntBetween(v.maxGroupSize, 1, 50)) errors.maxGroupSize = 'Group size must be 1 to 50.'
  if (!cleanList(v.inclusions).length) errors.inclusions = 'Add at least one inclusion.'
  if (!Array.isArray(v.images) || !v.images.length) errors.images = 'Choose at least one photo.'
  else if (v.images.length > 8) errors.images = 'Choose up to 8 photos.'

  const itinerary = Array.isArray(v.itinerary) ? v.itinerary : []
  if (Number.isInteger(days) && itinerary.length !== days) errors.itinerary = `Add a plan for each of the ${days} days.`
  itinerary.forEach((day, i) => {
    if (lengthOf(day?.title) < 2) errors[`itinerary_${i}_title`] = 'Enter a title for this day.'
  })

  const [full, partial] = Array.isArray(v.cancellationTiers) ? v.cancellationTiers : []
  if (!full || !partial || !(Number(full.daysBefore) > Number(partial.daysBefore)) || Number(partial.daysBefore) < 0) {
    errors.cancellationTiers = 'Full-refund days must be greater than partial-refund days.'
  } else if (!(Number(partial.refundPercent) >= 0 && Number(partial.refundPercent) < 100)) {
    errors.cancellationTiers = 'Partial refund must be 0 to 99%.'
  }

  throwIfErrors(errors)
  return destination
}

/** Human-readable policy shown next to the booking button, built from the two tiers. */
export function policyText([full, partial]) {
  const rest =
    partial.refundPercent > 0
      ? ` ${partial.refundPercent}% refund between ${full.daysBefore} and ${partial.daysBefore} days. No refund within ${partial.daysBefore} days.`
      : ` No refund within ${full.daysBefore} days.`
  return `Full refund up to ${full.daysBefore} days before departure.${rest}`
}

/** Only the fields a partner may set. partner, status, rating and featured are never taken from the request. */
function cleanPackage(v, destination) {
  const cancellationTiers = [
    { daysBefore: Number(v.cancellationTiers[0].daysBefore), refundPercent: 100 },
    { daysBefore: Number(v.cancellationTiers[1].daysBefore), refundPercent: Number(v.cancellationTiers[1].refundPercent) },
  ]
  return {
    title: text(v.title),
    destination: destination._id,
    category: v.category,
    summary: text(v.summary),
    durationDays: Number(v.durationDays),
    pricePerPerson: Number(v.pricePerPerson),
    maxGroupSize: Number(v.maxGroupSize),
    inclusions: cleanList(v.inclusions),
    exclusions: cleanList(v.exclusions),
    itinerary: v.itinerary.map((d, i) => ({ day: i + 1, title: text(d.title), description: text(d.description) })),
    images: v.images,
    cancellationTiers,
    cancellationPolicy: policyText(cancellationTiers),
  }
}

/** A unique slug: "kyoto-temples", or "kyoto-temples-x7k2" if taken. */
async function uniqueSlug(title, currentId) {
  const base = slugify(title) || 'package'
  let slug = base
  while (await Package.exists({ slug, _id: { $ne: currentId } })) {
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`
  }
  return slug
}

async function presentById(id, extra = {}) {
  const pkg = await Package.findById(id).populate(PACKAGE_POPULATE)
  return { ...presentPackage(pkg), ...extra }
}

// GET /api/partner/packages?status=&q=&page=
export async function listMyPackages(req, res) {
  const filter = { partner: req.user._id }
  if (req.query.status) filter.status = req.query.status
  const term = searchRegex(req.query.q)
  if (term) filter.title = term

  const { page, limit, skip } = getPaging(req.query, 10)
  const [packages, total] = await Promise.all([
    Package.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(PACKAGE_POPULATE),
    Package.countDocuments(filter),
  ])

  // How many paid requests are waiting on each package.
  const pending = await Booking.aggregate([
    { $match: { package: { $in: packages.map((p) => p._id) }, status: 'requested' } },
    { $group: { _id: '$package', count: { $sum: 1 } } },
  ])
  const pendingByPackage = new Map(pending.map((p) => [String(p._id), p.count]))

  const items = packages.map((p) => ({
    ...presentPackage(p),
    openDepartures: p.departures.filter((d) => d.isOpen && !isPast(d.startDate)).length,
    pendingRequests: pendingByPackage.get(String(p._id)) || 0,
  }))
  sendList(res, items, { page, limit, total })
}

// GET /api/partner/packages/:id — own package with booking counts per departure
export async function getMyPackage(req, res) {
  const pkg = await findOwnPackage(req)
  const counts = await Booking.aggregate([
    { $match: { package: pkg._id, status: { $ne: 'pending_payment' } } },
    { $group: { _id: '$departureId', count: { $sum: 1 } } },
  ])
  const byDeparture = new Map(counts.map((c) => [String(c._id), c.count]))
  const bookingsByDeparture = Object.fromEntries(pkg.departures.map((d) => [String(d._id), byDeparture.get(String(d._id)) || 0]))
  res.json({ data: await presentById(pkg._id, { bookingsByDeparture }) })
}

// POST /api/partner/packages — created as a draft
export async function createPackage(req, res) {
  const destination = await validatePackage(req.body)
  const data = cleanPackage(req.body, destination)
  const pkg = await Package.create({
    ...data,
    slug: await uniqueSlug(data.title),
    partner: req.user._id, // always the signed-in partner
    status: 'draft',
  })
  await logActivity(req.user._id, `Created package “${pkg.title}” (draft)`, `/partner/packages/${pkg._id}/edit`)
  res.status(201).json({ data: await presentById(pkg._id) })
}

// PATCH /api/partner/packages/:id
// Changing the price or length of a PUBLISHED package sends it back to admin review.
export async function updatePackage(req, res) {
  const pkg = await findOwnPackage(req)
  if (pkg.status === 'archived') throw httpError(409, 'Archived packages cannot be edited.')

  const destination = await validatePackage(req.body)
  const data = cleanPackage(req.body, destination)

  const tooSmall = pkg.departures.find((d) => d.seatsBooked > data.maxGroupSize)
  if (tooSmall) {
    throw httpError(409, `A departure already has ${tooSmall.seatsBooked} seats booked, more than the new group size.`, {
      maxGroupSize: 'Smaller than seats already booked.',
    })
  }

  const significant = pkg.status === 'published' && (data.pricePerPerson !== pkg.pricePerPerson || data.durationDays !== pkg.durationDays)
  if (data.title !== pkg.title) data.slug = await uniqueSlug(data.title, pkg._id)
  pkg.set(data)
  if (significant) pkg.status = 'pending_review'
  await pkg.save()

  if (significant) {
    await notifyAdmins('system', 'Package changed', `${pkg.title} changed price or length and needs review.`, '/admin/packages')
  }
  await logActivity(req.user._id, `Updated package “${pkg.title}”`, `/partner/packages/${pkg._id}/edit`)
  res.json({ data: await presentById(pkg._id, { sentForReview: significant }) })
}

// POST /api/partner/packages/:id/submit — draft/rejected → pending_review
export async function submitPackage(req, res) {
  const pkg = await findOwnPackage(req)
  if (!['draft', 'rejected'].includes(pkg.status)) throw httpError(409, 'Only drafts and rejected packages can be submitted.')
  if (!pkg.departures.some((d) => d.isOpen && !isPast(d.startDate))) throw httpError(409, 'Add at least one future departure before submitting.')

  pkg.status = 'pending_review'
  pkg.moderationNote = ''
  await pkg.save()

  await notifyAdmins('system', 'Package awaiting review', `${pkg.title} was submitted by ${req.user.name}.`, '/admin/packages')
  await logActivity(req.user._id, `Submitted “${pkg.title}” for review`)
  res.json({ data: await presentById(pkg._id) })
}

// PATCH /api/partner/packages/:id/archive — blocked while upcoming bookings exist
export async function archivePackage(req, res) {
  const pkg = await findOwnPackage(req)
  const live = await Booking.countDocuments({ package: pkg._id, status: { $in: SEAT_HOLDING_STATUSES }, departureDate: { $gte: todayISO() } })
  if (live) throw httpError(409, `This package has ${live} upcoming ${live === 1 ? 'booking' : 'bookings'}. Resolve them before archiving.`)

  pkg.status = 'archived'
  pkg.featured = false
  await pkg.save()
  await logActivity(req.user._id, `Archived “${pkg.title}”`)
  res.json({ data: await presentById(pkg._id) })
}

// --- Departures ---------------------------------------------------------------

// POST /api/partner/packages/:id/departures  { startDate, seatsTotal }
export async function addDeparture(req, res) {
  const pkg = await findOwnPackage(req)
  const { startDate, seatsTotal } = req.body

  const errors = {}
  if (!isDateOnly(startDate) || startDate <= todayISO()) errors.startDate = 'Choose a date after today.'
  else if (pkg.departures.some((d) => d.startDate === startDate)) errors.startDate = 'A departure already exists on this date.'
  if (!isIntBetween(seatsTotal, 1, pkg.maxGroupSize)) errors.seatsTotal = `Seats must be 1 to ${pkg.maxGroupSize} (the group size).`
  throwIfErrors(errors)

  pkg.departures.push({ startDate, seatsTotal: Number(seatsTotal), seatsBooked: 0, isOpen: true })
  await pkg.save()
  const dep = pkg.departures.at(-1)
  res.status(201).json({ data: { id: String(dep._id), startDate: dep.startDate, seatsTotal: dep.seatsTotal, seatsBooked: 0, isOpen: true, seatsLeft: dep.seatsTotal } })
}

// PATCH /api/partner/packages/:id/departures/:depId  { seatsTotal?, isOpen? }
export async function updateDeparture(req, res) {
  const pkg = await findOwnPackage(req)
  const dep = pkg.departures.id(req.params.depId)
  if (!dep) throw httpError(404, 'Departure not found.')

  if ('seatsTotal' in req.body) {
    const seats = Number(req.body.seatsTotal)
    if (!isIntBetween(req.body.seatsTotal, 1, pkg.maxGroupSize)) {
      throw httpError(400, `Seats must be 1 to ${pkg.maxGroupSize}.`, { seatsTotal: `1 to ${pkg.maxGroupSize}` })
    }
    if (seats < dep.seatsBooked) {
      throw httpError(409, `${dep.seatsBooked} seats are already booked on this departure.`, { seatsTotal: `At least ${dep.seatsBooked}` })
    }
    dep.seatsTotal = seats
  }
  if ('isOpen' in req.body) {
    if (req.body.isOpen && isPast(dep.startDate)) throw httpError(409, 'Past departures cannot be reopened.')
    dep.isOpen = Boolean(req.body.isOpen)
  }

  await pkg.save()
  res.json({ data: { id: String(dep._id), startDate: dep.startDate, seatsTotal: dep.seatsTotal, seatsBooked: dep.seatsBooked, isOpen: dep.isOpen, seatsLeft: dep.seatsTotal - dep.seatsBooked } })
}

// DELETE /api/partner/packages/:id/departures/:depId — only if nobody booked it
export async function deleteDeparture(req, res) {
  const pkg = await findOwnPackage(req)
  const dep = pkg.departures.id(req.params.depId)
  if (!dep) throw httpError(404, 'Departure not found.')
  if (await Booking.exists({ package: pkg._id, departureId: dep._id, status: { $ne: 'cancelled' } })) {
    throw httpError(409, 'This departure has bookings. Close it instead of deleting it.')
  }
  dep.deleteOne()
  await pkg.save()
  res.json({ message: 'Departure deleted.' })
}

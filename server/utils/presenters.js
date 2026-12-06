// "Presenters" turn database documents into the exact JSON shapes the React app
// expects (see docs/FRONTEND_INTEGRATION.md §4). Keeping this in one place means
// controllers stay short and every endpoint returns the same field names.
import Package from '../models/Package.js'
import Review from '../models/Review.js'
import Trip from '../models/Trip.js'
import { daysUntil, tripLength } from './dates.js'
import { refundPercent } from './ratings.js'

// Fields to load with populate() whenever a package is returned.
export const PACKAGE_POPULATE = [
  { path: 'destination', select: 'slug name country bestSeason coordinates images' },
  { path: 'partner', select: 'name partnerProfile' },
]

/** Partner card info: business name, city, verified badge. */
export function partnerInfo(user) {
  if (!user) return { _id: null, name: 'Unknown partner', city: '', verified: false }
  return {
    _id: user._id,
    name: user.partnerProfile?.businessName || user.name,
    city: user.partnerProfile?.city || '',
    since: user.partnerProfile?.since,
    verified: Boolean(user.partnerProfile?.verified),
  }
}

export const seatsLeft = (dep) => Math.max(0, dep.seatsTotal - dep.seatsBooked)

export function presentDeparture(dep) {
  return {
    id: String(dep._id),
    startDate: dep.startDate,
    seatsTotal: dep.seatsTotal,
    seatsBooked: dep.seatsBooked,
    isOpen: dep.isOpen,
    seatsLeft: seatsLeft(dep),
  }
}

/** A package with populated destination and partner (use PACKAGE_POPULATE). */
export function presentPackage(pkg) {
  const p = pkg.toJSON()
  const dest = pkg.destination
  return {
    ...p,
    destinationSlug: dest?.slug || null,
    destination: dest?.slug
      ? { _id: dest._id, slug: dest.slug, name: dest.name, country: dest.country, bestSeason: dest.bestSeason, coordinates: dest.coordinates }
      : null,
    partnerId: pkg.partner?._id || pkg.partner,
    partner: partnerInfo(pkg.partner?._id ? pkg.partner : null),
    departures: [...pkg.departures].sort((a, b) => a.startDate.localeCompare(b.startDate)).map(presentDeparture),
  }
}

/**
 * Starting price, package count and average rating for each destination,
 * worked out from its PUBLISHED packages. Returns a Map keyed by destination id.
 */
export async function destinationStats(destinationIds) {
  const rows = await Package.aggregate([
    { $match: { status: 'published', destination: { $in: destinationIds } } },
    {
      $group: {
        _id: '$destination',
        cheapest: { $min: '$pricePerPerson' },
        packageCount: { $sum: 1 },
        ratingTotal: { $sum: { $multiply: [{ $ifNull: ['$rating', 0] }, '$reviewCount'] } },
        reviewCount: { $sum: '$reviewCount' },
      },
    },
  ])
  return new Map(rows.map((r) => [String(r._id), r]))
}

export function presentDestination(dest, stats) {
  const d = dest.toJSON ? dest.toJSON() : dest
  const s = stats?.get(String(d._id))
  return {
    ...d,
    startingPrice: s ? s.cheapest : (d.startingPrice ?? null),
    packageCount: s ? s.packageCount : 0,
    rating: s && s.reviewCount ? Math.round((s.ratingTotal / s.reviewCount) * 10) / 10 : null,
  }
}

// Fields to load with populate() whenever a booking is returned.
export const BOOKING_POPULATE = [
  {
    path: 'package',
    select: 'slug title images durationDays cancellationPolicy cancellationTiers destination departures',
    populate: { path: 'destination', select: 'name' },
  },
  { path: 'traveller', select: 'name email' },
  { path: 'partner', select: 'name partnerProfile' },
]

/** Bookings with packageInfo, travellerInfo, partnerInfo and their review (if any). */
export async function presentBookings(bookings) {
  const reviews = await Review.find({ booking: { $in: bookings.map((b) => b._id) } }).select('booking rating status')
  const reviewByBooking = new Map(reviews.map((r) => [String(r.booking), r]))

  return bookings.map((b) => {
    const json = b.toJSON()
    const pkg = b.package
    const review = reviewByBooking.get(String(b._id))
    return {
      ...json,
      package: pkg?._id || b.package,
      traveller: b.traveller?._id || b.traveller,
      partner: b.partner?._id || b.partner,
      packageInfo: pkg?._id
        ? {
            _id: pkg._id,
            slug: pkg.slug,
            title: pkg.title,
            image: pkg.images?.[0],
            durationDays: pkg.durationDays,
            cancellationPolicy: pkg.cancellationPolicy,
            cancellationTiers: pkg.cancellationTiers,
            destinationName: pkg.destination?.name,
          }
        : null,
      travellerInfo: b.traveller?._id ? { _id: b.traveller._id, name: b.traveller.name, email: b.traveller.email } : null,
      partnerInfo: partnerInfo(b.partner?._id ? b.partner : null),
      review: review ? { _id: review._id, rating: review.rating, status: review.status } : null,
    }
  })
}

/** Booking detail page: list fields plus countdown, seats and refund figures. */
export async function presentBookingDetail(booking, user) {
  const [base] = await presentBookings([booking])
  const dep = booking.package?.departures?.find((d) => String(d._id) === String(booking.departureId))
  const days = daysUntil(booking.departureDate)
  const detail = {
    ...base,
    daysUntilDeparture: days,
    seatsLeftOnDeparture: dep ? seatsLeft(dep) : 0,
    refundPercentNow: refundPercent(base.packageInfo?.cancellationTiers || [], days),
  }
  if (user.role === 'traveller') {
    const trip = await Trip.findOne({ booking: booking._id, traveller: user._id }).select('_id')
    detail.tripId = trip?._id || null
  }
  return detail
}

/** Reviews with the author's name and the package title/slug. Populate traveller and package first. */
export function presentReview(review) {
  const r = review.toJSON()
  return {
    ...r,
    traveller: review.traveller?._id || review.traveller,
    package: review.package?._id || review.package,
    authorName: review.traveller?.name || 'Traveller',
    packageTitle: review.package?.title,
    packageSlug: review.package?.slug,
  }
}

/** Trip with destination slug, destinationInfo and planning totals. */
export function presentTrip(trip, { itemCount = 0, plannedCost = 0, spent = 0 } = {}) {
  const t = trip.toJSON()
  const dest = trip.destination
  return {
    ...t,
    destination: dest?.slug || null,
    destinationInfo: dest?.slug
      ? { slug: dest.slug, name: dest.name, country: dest.country, image: dest.images?.[0], coordinates: dest.coordinates }
      : null,
    days: tripLength(trip.startDate, trip.endDate),
    daysUntilStart: daysUntil(trip.startDate),
    itemCount,
    plannedCost,
    spent,
  }
}

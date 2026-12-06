// Dashboard numbers for partners and admins, computed with MongoDB queries and aggregations.
import Package from '../models/Package.js'
import Booking from '../models/Booking.js'
import User from '../models/User.js'
import Destination from '../models/Destination.js'
import Review from '../models/Review.js'
import Activity from '../models/Activity.js'
import { lastMonths } from '../utils/dates.js'
import { seatsLeft } from '../utils/presenters.js'
import { BOOKING_STATUSES, EARNING_STATUSES } from '../utils/constants.js'

/** Bookings and (mock) revenue for each of the last 6 months. */
async function monthlyBookings(match) {
  const months = lastMonths(6)
  const rows = await Booking.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        count: { $sum: 1 },
        amount: { $sum: { $cond: [{ $in: ['$status', EARNING_STATUSES] }, '$totalAmount', 0] } },
      },
    },
  ])
  return months.map((month) => {
    const row = rows.find((r) => r._id === month)
    return { month, count: row?.count || 0, amount: row?.amount || 0 }
  })
}

/** Sum of totalAmount for bookings that count as (mock) revenue. */
async function revenue(match) {
  const [row] = await Booking.aggregate([{ $match: { ...match, status: { $in: EARNING_STATUSES } } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }])
  return row?.total || 0
}

// GET /api/partner/stats
export async function getPartnerStats(req, res) {
  const partner = req.user._id
  const packages = await Package.find({ partner })
  const bookingMatch = { partner, status: { $ne: 'pending_payment' } }

  const statusCounts = await Booking.aggregate([{ $match: bookingMatch }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  const countOf = (status) => statusCounts.find((s) => s._id === status)?.n || 0

  const perPackage = await Booking.aggregate([
    { $match: { partner, status: { $in: EARNING_STATUSES } } },
    { $group: { _id: '$package', amount: { $sum: '$totalAmount' } } },
  ])

  const rated = packages.filter((p) => p.rating != null)
  const today = new Date().toISOString().slice(0, 10)
  const upcomingDepartures = packages
    .filter((p) => p.status === 'published')
    .flatMap((p) =>
      p.departures
        .filter((d) => d.startDate >= today)
        .map((d) => ({ id: String(d._id), startDate: d.startDate, seatsTotal: d.seatsTotal, seatsBooked: d.seatsBooked, isOpen: d.isOpen, seatsLeft: seatsLeft(d), packageId: p._id, packageTitle: p.title })),
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 5)

  res.json({
    data: {
      packages: {
        published: packages.filter((p) => p.status === 'published').length,
        draft: packages.filter((p) => p.status === 'draft').length,
        pending: packages.filter((p) => p.status === 'pending_review').length,
      },
      bookings: {
        requested: countOf('requested'),
        confirmed: countOf('confirmed'),
        cancellationRequests: countOf('cancellation_requested'),
        completed: countOf('completed'),
      },
      revenueMock: await revenue({ partner }),
      averageRating: rated.length ? Math.round((rated.reduce((s, p) => s + p.rating, 0) / rated.length) * 10) / 10 : null,
      bookingsByMonth: await monthlyBookings(bookingMatch),
      revenueByPackage: perPackage
        .map((row) => ({ title: packages.find((p) => String(p._id) === String(row._id))?.title || 'Package', amount: row.amount }))
        .filter((x) => x.amount > 0)
        .sort((a, b) => b.amount - a.amount),
      upcomingDepartures,
    },
  })
}

// GET /api/admin/stats
export async function getAdminStats(req, res) {
  const [
    travellers,
    partners,
    suspended,
    unverifiedPartners,
    activeDestinations,
    totalDestinations,
    publishedPackages,
    pendingPackages,
    pendingReviews,
    totalBookings,
  ] = await Promise.all([
    User.countDocuments({ role: 'traveller' }),
    User.countDocuments({ role: 'partner' }),
    User.countDocuments({ status: 'suspended' }),
    User.countDocuments({ role: 'partner', 'partnerProfile.verified': { $ne: true } }),
    Destination.countDocuments({ isActive: true }),
    Destination.countDocuments(),
    Package.countDocuments({ status: 'published' }),
    Package.countDocuments({ status: 'pending_review' }),
    Review.countDocuments({ status: 'pending' }),
    Booking.countDocuments(),
  ])

  const statusRows = await Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
  const byStatus = BOOKING_STATUSES.map((status) => ({ status, count: statusRows.find((r) => r._id === status)?.count || 0 }))

  // Bookings per destination: booking → package → destination.
  const topDestinations = await Booking.aggregate([
    { $lookup: { from: 'packages', localField: 'package', foreignField: '_id', as: 'pkg' } },
    { $unwind: '$pkg' },
    { $group: { _id: '$pkg.destination', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 6 },
    { $lookup: { from: 'destinations', localField: '_id', foreignField: '_id', as: 'dest' } },
    { $unwind: '$dest' },
    { $project: { _id: 0, name: '$dest.name', count: 1 } },
  ])

  const activity = await Activity.find().sort({ at: -1 }).limit(8).populate('user', 'name')
  const recentActivity = activity.map((a) => ({ _id: a._id, text: a.text, link: a.link, at: a.at, user: a.user?._id, userName: a.user?.name }))

  res.json({
    data: {
      users: { travellers, partners, suspended, unverifiedPartners },
      destinations: { active: activeDestinations, total: totalDestinations },
      packages: { published: publishedPackages, pending: pendingPackages },
      reviews: { pending: pendingReviews },
      bookings: { total: totalBookings, byStatus },
      revenueMock: await revenue({}),
      bookingsByMonth: await monthlyBookings({}),
      topDestinations,
      recentActivity,
    },
  })
}

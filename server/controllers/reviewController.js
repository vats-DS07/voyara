// Reviews: travellers write them for completed bookings, partners reply, admins moderate.
import mongoose from 'mongoose'
import Review from '../models/Review.js'
import Booking from '../models/Booking.js'
import Package from '../models/Package.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { notify, notifyAdmins, logActivity } from '../utils/notify.js'
import { updatePackageRating } from '../utils/ratings.js'
import { getPaging, sendList } from '../utils/pagination.js'
import { BOOKING_POPULATE, presentBookings, presentReview } from '../utils/presenters.js'
import { text, lengthOf, isIntBetween } from '../utils/validators.js'

const REVIEW_POPULATE = [
  { path: 'traveller', select: 'name' },
  { path: 'package', select: 'title slug partner' },
]

function validateReview(v) {
  const errors = {}
  if (!isIntBetween(v.rating, 1, 5)) errors.rating = 'Choose a rating from 1 to 5 stars.'
  if (lengthOf(v.title) > 80) errors.title = 'Keep the title under 80 characters.'
  const length = lengthOf(v.comment)
  if (length < 20) errors.comment = 'Write at least 20 characters so others can learn from your trip.'
  else if (length > 1000) errors.comment = 'Keep the review under 1000 characters.'
  throwIfErrors(errors)
}

// --- Traveller ----------------------------------------------------------------

// GET /api/reviews/eligible — own completed bookings without a review yet
export async function listReviewableBookings(req, res) {
  const reviewed = await Review.find({ traveller: req.user._id }).distinct('booking')
  const bookings = await Booking.find({ traveller: req.user._id, status: 'completed', _id: { $nin: reviewed } })
    .sort({ departureDate: -1 })
    .populate(BOOKING_POPULATE)
  res.json({ data: await presentBookings(bookings) })
}

// GET /api/reviews/mine
export async function listMyReviews(req, res) {
  const reviews = await Review.find({ traveller: req.user._id }).sort({ createdAt: -1 }).populate(REVIEW_POPULATE)
  res.json({ data: reviews.map(presentReview) })
}

// POST /api/reviews  { bookingId, rating, title?, comment } — created as "pending" for moderation
export async function createReview(req, res) {
  // Only a real id may reach the query (a JSON object would act as a filter, e.g. {"$ne": null}).
  if (!mongoose.isValidObjectId(req.body.bookingId)) throw httpError(404, 'Booking not found.')
  const booking = await Booking.findOne({ _id: req.body.bookingId, traveller: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')
  if (booking.status !== 'completed') throw httpError(409, 'You can review a trip only after it is completed.')
  if (await Review.exists({ booking: booking._id })) throw httpError(409, 'You have already reviewed this trip.')
  validateReview(req.body)

  const review = await Review.create({
    booking: booking._id,
    traveller: req.user._id,
    package: booking.package,
    rating: Number(req.body.rating),
    title: text(req.body.title),
    comment: text(req.body.comment),
    status: 'pending',
  })

  await notifyAdmins('system', 'Review awaiting moderation', `New ${review.rating}-star review from ${req.user.name}.`, '/admin/reviews')
  await logActivity(req.user._id, `Reviewed booking ${booking.reference}`, '/traveller/reviews')
  res.status(201).json({ data: review })
}

// PATCH /api/reviews/:id — own review, only while it is still pending
export async function updateMyReview(req, res) {
  const review = await Review.findOne({ _id: req.params.id, traveller: req.user._id })
  if (!review) throw httpError(404, 'Review not found.')
  if (review.status !== 'pending') throw httpError(409, 'Published reviews can no longer be edited.')
  validateReview(req.body)
  review.set({ rating: Number(req.body.rating), title: text(req.body.title), comment: text(req.body.comment) })
  await review.save()
  res.json({ data: review })
}

// --- Partner ------------------------------------------------------------------

// GET /api/partner/reviews?packageId=&unanswered=true&page= — approved reviews on own packages
export async function listPartnerReviews(req, res) {
  const ownPackageIds = await Package.find({ partner: req.user._id }).distinct('_id')
  const filter = { package: { $in: ownPackageIds }, status: 'approved' }
  if (req.query.packageId) filter.package = ownPackageIds.find((id) => String(id) === req.query.packageId) || null
  if (req.query.unanswered === 'true') filter.partnerReply = ''

  const { page, limit, skip } = getPaging(req.query, 10)
  const [reviews, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(REVIEW_POPULATE),
    Review.countDocuments(filter),
  ])
  sendList(res, reviews.map(presentReview), { page, limit, total })
}

// PATCH /api/partner/reviews/:id/reply  { partnerReply }
export async function replyToReview(req, res) {
  const review = await Review.findById(req.params.id).populate('package', 'title partner')
  if (!review || String(review.package?.partner) !== String(req.user._id)) throw httpError(404, 'Review not found.')

  const length = lengthOf(req.body.partnerReply)
  if (length < 5 || length > 500) throw httpError(400, 'Replies must be 5 to 500 characters.', { partnerReply: 'Write 5 to 500 characters.' })

  review.partnerReply = text(req.body.partnerReply)
  await review.save()
  await notify(review.traveller, 'review_received', 'The partner replied to your review', `${review.package.title}: “${review.partnerReply.slice(0, 60)}”`, '/traveller/reviews')
  res.json({ data: { ...review.toJSON(), package: review.package._id } })
}

// --- Admin --------------------------------------------------------------------

// GET /api/admin/reviews?status=&page=
export async function listAllReviews(req, res) {
  const filter = {}
  if (req.query.status) filter.status = req.query.status
  const { page, limit, skip } = getPaging(req.query, 10)
  const [reviews, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(REVIEW_POPULATE),
    Review.countDocuments(filter),
  ])
  sendList(res, reviews.map(presentReview), { page, limit, total })
}

// PATCH /api/admin/reviews/:id/status  { status: 'approved' | 'hidden' } — then recalculate the package rating
export async function moderateReview(req, res) {
  const { status } = req.body
  if (!['approved', 'hidden'].includes(status)) throw httpError(400, 'Choose approve or hide.')
  const review = await Review.findById(req.params.id).populate('package', 'title partner')
  if (!review) throw httpError(404, 'Review not found.')

  review.status = status
  await review.save()
  await updatePackageRating(review.package._id)

  if (status === 'approved') {
    await notify(review.traveller, 'system', 'Your review is live', `Your review of ${review.package.title} is now public.`, '/traveller/reviews')
    await notify(review.package.partner, 'review_received', 'New review', `A ${review.rating}-star review was published on ${review.package.title}.`, '/partner/reviews')
  }
  await logActivity(req.user._id, `${status === 'approved' ? 'Approved' : 'Hid'} a review on ${review.package.title}`, '/admin/reviews')
  res.json({ data: { ...review.toJSON(), package: review.package._id } })
}

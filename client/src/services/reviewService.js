// Reviews: travellers write, partners reply, admins moderate.
import { USE_MOCK, mock, http, fail, requireRole, paginate, notify, logActivity } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { enrichBooking } from '../store/selectors'

const withNames = (db, r) => {
  const p = db.packages.find((x) => x._id === r.package)
  return { ...r, authorName: db.users.find((u) => u._id === r.traveller)?.name || 'Traveller', packageTitle: p?.title, packageSlug: p?.slug }
}

function validateReview(v) {
  const errors = {}
  const rating = Number(v.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Choose a rating from 1 to 5 stars.'
  if (v.title && v.title.trim().length > 80) errors.title = 'Keep the title under 80 characters.'
  const len = (v.comment || '').trim().length
  if (len < 20) errors.comment = 'Write at least 20 characters so others can learn from your trip.'
  else if (len > 1000) errors.comment = 'Keep the review under 1000 characters.'
  if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
}

/** Completed bookings the traveller has not reviewed yet. */
export const listReviewableBookings = () =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        return db.bookings
          .filter((b) => b.traveller === user._id && b.status === 'completed' && !db.reviews.some((r) => r.booking === b._id))
          .map((b) => enrichBooking(db, b))
      })
    : http.get('/reviews/eligible')

export const listMyReviews = () =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        return db.reviews
          .filter((r) => r.traveller === user._id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((r) => withNames(db, r))
      })
    : http.get('/reviews/mine')

export const createReview = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const b = db.bookings.find((x) => x._id === values.bookingId && x.traveller === user._id)
          if (!b) fail(404, 'Booking not found.')
          if (b.status !== 'completed') fail(409, 'You can review a trip only after it is completed.')
          if (db.reviews.some((r) => r.booking === b._id)) fail(409, 'You have already reviewed this trip.')
          validateReview(values)
          const review = {
            _id: uid('r'),
            booking: b._id,
            traveller: user._id,
            package: b.package,
            rating: Number(values.rating),
            title: (values.title || '').trim(),
            comment: values.comment.trim(),
            status: 'pending',
            partnerReply: '',
            createdAt: new Date().toISOString(),
          }
          db.reviews.push(review)
          db.users.filter((u) => u.role === 'admin').forEach((a) => notify(db, a._id, 'system', 'Review awaiting moderation', `New ${review.rating}-star review from ${user.name}.`, '/admin/reviews'))
          logActivity(db, user._id, `Reviewed booking ${b.reference}`, '/traveller/reviews')
          return review
        }),
      )
    : http.post('/reviews', values)

export const updateMyReview = (id, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const r = db.reviews.find((x) => x._id === id && x.traveller === user._id)
          if (!r) fail(404, 'Review not found.')
          if (r.status !== 'pending') fail(409, 'Published reviews can no longer be edited.')
          validateReview(values)
          Object.assign(r, { rating: Number(values.rating), title: (values.title || '').trim(), comment: values.comment.trim() })
          return r
        }),
      )
    : http.patch(`/reviews/${id}`, values)

export const listPartnerReviews = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['partner'])
        const own = db.packages.filter((p) => p.partner === user._id).map((p) => p._id)
        const items = db.reviews
          .filter((r) => own.includes(r.package) && r.status === 'approved')
          .filter((r) => !params.packageId || r.package === params.packageId)
          .filter((r) => !params.unanswered || !r.partnerReply)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((r) => withNames(db, r))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/partner/reviews', params)

export const replyToReview = (id, partnerReply) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const r = db.reviews.find((x) => x._id === id)
          const pkg = r && db.packages.find((p) => p._id === r.package && p.partner === user._id)
          if (!pkg) fail(404, 'Review not found.')
          const len = (partnerReply || '').trim().length
          if (len < 5 || len > 500) fail(400, 'Replies must be 5 to 500 characters.', { partnerReply: 'Write 5 to 500 characters.' })
          r.partnerReply = partnerReply.trim()
          notify(db, r.traveller, 'review_received', 'The partner replied to your review', `${pkg.title}: “${r.partnerReply.slice(0, 60)}”`, '/traveller/reviews')
          return r
        }),
      )
    : http.patch(`/partner/reviews/${id}/reply`, { partnerReply })

export const listAllReviews = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const items = db.reviews
          .filter((r) => !params.status || r.status === params.status)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((r) => withNames(db, r))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/admin/reviews', params)

export const moderateReview = (id, status) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['admin'], db)
          if (!['approved', 'hidden'].includes(status)) fail(400, 'Choose approve or hide.')
          const r = db.reviews.find((x) => x._id === id)
          if (!r) fail(404, 'Review not found.')
          r.status = status
          const pkg = db.packages.find((p) => p._id === r.package)
          if (status === 'approved') {
            notify(db, r.traveller, 'system', 'Your review is live', `Your review of ${pkg?.title} is now public.`, '/traveller/reviews')
            notify(db, pkg?.partner, 'review_received', 'New review', `A ${r.rating}-star review was published on ${pkg?.title}.`, '/partner/reviews')
          }
          logActivity(db, user._id, `${status === 'approved' ? 'Approved' : 'Hid'} a review on ${pkg?.title}`, '/admin/reviews')
          return r
        }),
      )
    : http.patch(`/admin/reviews/${id}/status`, { status })

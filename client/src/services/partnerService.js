// Travel partner: own packages, departures (availability) and analytics.
import { USE_MOCK, mock, http, fail, requireRole, paginate, notify, logActivity, slugify, isPast } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { enrichPackage, destinationBySlug, ratingFor, seatsLeft } from '../store/selectors'
import { CATEGORIES } from '../data/destinations'

const ownPackage = (db, user, id) => {
  const p = db.packages.find((x) => x._id === id && x.partner === user._id)
  if (!p) fail(404, 'Package not found.')
  return p
}

export function validatePackage(db, v) {
  const errors = {}
  const len = (s) => (s || '').trim().length
  if (len(v.title) < 3 || len(v.title) > 100) errors.title = 'Title must be 3 to 100 characters.'
  if (!destinationBySlug(db, v.destinationSlug)) errors.destinationSlug = 'Choose a destination.'
  if (!CATEGORIES.some((c) => c.id === v.category)) errors.category = 'Choose a trip type.'
  if (len(v.summary) < 20 || len(v.summary) > 300) errors.summary = 'Summary must be 20 to 300 characters.'
  const days = Number(v.durationDays)
  if (!Number.isInteger(days) || days < 1 || days > 30) errors.durationDays = 'Enter 1 to 30 days.'
  const price = Number(v.pricePerPerson)
  if (!Number.isInteger(price) || price < 1000) errors.pricePerPerson = 'Enter a whole-rupee price of at least ₹1,000.'
  const size = Number(v.maxGroupSize)
  if (!Number.isInteger(size) || size < 1 || size > 50) errors.maxGroupSize = 'Group size must be 1 to 50.'
  if (!(v.inclusions || []).filter((x) => x.trim()).length) errors.inclusions = 'Add at least one inclusion.'
  if (!(v.images || []).length) errors.images = 'Choose at least one photo.'
  if ((v.images || []).length > 8) errors.images = 'Choose up to 8 photos.'
  const it = v.itinerary || []
  if (Number.isInteger(days) && it.length !== days) errors.itinerary = `Add a plan for each of the ${days} days.`
  it.forEach((d, i) => {
    if (len(d.title) < 2) errors[`itinerary_${i}_title`] = 'Enter a title for this day.'
  })
  const t = v.cancellationTiers || []
  const [full, partial] = t
  if (!full || !partial || !(Number(full.daysBefore) > Number(partial.daysBefore)) || Number(partial.daysBefore) < 0)
    errors.cancellationTiers = 'Full-refund days must be greater than partial-refund days.'
  else if (!(Number(partial.refundPercent) >= 0 && Number(partial.refundPercent) < 100)) errors.cancellationTiers = 'Partial refund must be 0 to 99%.'
  return errors
}

export const policyText = (tiers) => {
  const [full, partial] = tiers
  const part =
    Number(partial.refundPercent) > 0
      ? ` ${partial.refundPercent}% refund between ${full.daysBefore} and ${partial.daysBefore} days. No refund within ${partial.daysBefore} days.`
      : ` No refund within ${full.daysBefore} days.`
  return `Full refund up to ${full.daysBefore} days before departure.${part}`
}

const cleanPackage = (v) => ({
  title: v.title.trim(),
  destinationSlug: v.destinationSlug,
  category: v.category,
  summary: v.summary.trim(),
  durationDays: Number(v.durationDays),
  pricePerPerson: Number(v.pricePerPerson),
  maxGroupSize: Number(v.maxGroupSize),
  inclusions: v.inclusions.map((x) => x.trim()).filter(Boolean),
  exclusions: (v.exclusions || []).map((x) => x.trim()).filter(Boolean),
  itinerary: v.itinerary.map((d, i) => ({ day: i + 1, title: d.title.trim(), description: (d.description || '').trim() })),
  images: v.images,
  cancellationTiers: v.cancellationTiers.map((t) => ({ daysBefore: Number(t.daysBefore), refundPercent: Number(t.refundPercent) })),
})

export const listMyPackages = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['partner'])
        const term = (params.q || '').trim().toLowerCase()
        const items = db.packages
          .filter((p) => p.partner === user._id)
          .filter((p) => !params.status || p.status === params.status)
          .filter((p) => !term || p.title.toLowerCase().includes(term))
          .map((p) => ({
            ...enrichPackage(db, p),
            openDepartures: p.departures.filter((d) => d.isOpen && !isPast(d.startDate)).length,
            pendingRequests: db.bookings.filter((b) => b.package === p._id && b.status === 'requested').length,
          }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/partner/packages', params)

export const getMyPackage = (id) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['partner'])
        const p = ownPackage(db, user, id)
        const bookingsByDeparture = Object.fromEntries(
          p.departures.map((d) => [d.id, db.bookings.filter((b) => b.package === p._id && b.departureId === d.id && b.status !== 'pending_payment').length]),
        )
        return { ...enrichPackage(db, p), bookingsByDeparture }
      })
    : http.get(`/partner/packages/${id}`)

export const createPackage = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const errors = validatePackage(db, values)
          if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
          const data = cleanPackage(values)
          let slug = slugify(data.title)
          if (db.packages.some((p) => p.slug === slug)) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`
          const pkg = {
            _id: uid('k'),
            slug,
            partner: user._id,
            partnerId: user._id,
            ...data,
            cancellationPolicy: policyText(data.cancellationTiers),
            departures: [],
            status: 'draft',
            featured: false,
            createdAt: new Date().toISOString(),
          }
          db.packages.push(pkg)
          logActivity(db, user._id, `Created package “${pkg.title}” (draft)`, `/partner/packages/${pkg._id}/edit`)
          return pkg
        }),
      )
    : http.post('/partner/packages', values)

export const updatePackage = (id, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const p = ownPackage(db, user, id)
          if (p.status === 'archived') fail(409, 'Archived packages cannot be edited.')
          const errors = validatePackage(db, values)
          if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
          const data = cleanPackage(values)
          const tooSmall = p.departures.find((d) => d.seatsBooked > data.maxGroupSize)
          if (tooSmall) fail(409, `A departure already has ${tooSmall.seatsBooked} seats booked, more than the new group size.`, { maxGroupSize: 'Smaller than seats already booked.' })
          const significant = p.status === 'published' && (data.pricePerPerson !== p.pricePerPerson || data.durationDays !== p.durationDays)
          Object.assign(p, data, { cancellationPolicy: policyText(data.cancellationTiers) })
          if (significant) {
            p.status = 'pending_review'
            db.users.filter((u) => u.role === 'admin').forEach((a) => notify(db, a._id, 'system', 'Package changed', `${p.title} changed price or length and needs review.`, '/admin/packages'))
          }
          logActivity(db, user._id, `Updated package “${p.title}”`, `/partner/packages/${id}/edit`)
          return { ...p, sentForReview: significant }
        }),
      )
    : http.patch(`/partner/packages/${id}`, values)

export const submitPackage = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const p = ownPackage(db, user, id)
          if (!['draft', 'rejected'].includes(p.status)) fail(409, 'Only drafts and rejected packages can be submitted.')
          if (!p.departures.some((d) => d.isOpen && !isPast(d.startDate))) fail(409, 'Add at least one future departure before submitting.')
          p.status = 'pending_review'
          p.moderationNote = ''
          db.users.filter((u) => u.role === 'admin').forEach((a) => notify(db, a._id, 'system', 'Package awaiting review', `${p.title} was submitted by ${user.name}.`, '/admin/packages'))
          logActivity(db, user._id, `Submitted “${p.title}” for review`)
          return p
        }),
      )
    : http.post(`/partner/packages/${id}/submit`)

export const archivePackage = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const p = ownPackage(db, user, id)
          const live = db.bookings.filter((b) => b.package === id && ['requested', 'confirmed', 'cancellation_requested'].includes(b.status) && !isPast(b.departureDate))
          if (live.length) fail(409, `This package has ${live.length} upcoming ${live.length === 1 ? 'booking' : 'bookings'}. Resolve them before archiving.`)
          p.status = 'archived'
          logActivity(db, user._id, `Archived “${p.title}”`)
          return p
        }),
      )
    : http.patch(`/partner/packages/${id}/archive`)

// --- Availability (departures) ------------------------------------------

export const addDeparture = (packageId, { startDate, seatsTotal }) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const p = ownPackage(db, user, packageId)
          const errors = {}
          if (!startDate || isPast(startDate) || startDate === new Date().toISOString().slice(0, 10)) errors.startDate = 'Choose a date after today.'
          const seats = Number(seatsTotal)
          if (!Number.isInteger(seats) || seats < 1 || seats > p.maxGroupSize) errors.seatsTotal = `Seats must be 1 to ${p.maxGroupSize} (the group size).`
          if (p.departures.some((d) => d.startDate === startDate)) errors.startDate = 'A departure already exists on this date.'
          if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
          const dep = { id: uid('dep'), startDate, seatsTotal: seats, seatsBooked: 0, isOpen: true }
          p.departures.push(dep)
          p.departures.sort((a, b) => a.startDate.localeCompare(b.startDate))
          return dep
        }),
      )
    : http.post(`/partner/packages/${packageId}/departures`, { startDate, seatsTotal })

export const updateDeparture = (packageId, depId, changes) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const p = ownPackage(db, user, packageId)
          const d = p.departures.find((x) => x.id === depId)
          if (!d) fail(404, 'Departure not found.')
          if ('seatsTotal' in changes) {
            const seats = Number(changes.seatsTotal)
            if (!Number.isInteger(seats) || seats < 1 || seats > p.maxGroupSize) fail(400, `Seats must be 1 to ${p.maxGroupSize}.`, { seatsTotal: `1 to ${p.maxGroupSize}` })
            if (seats < d.seatsBooked) fail(409, `${d.seatsBooked} seats are already booked on this departure.`, { seatsTotal: `At least ${d.seatsBooked}` })
            d.seatsTotal = seats
          }
          if ('isOpen' in changes) {
            if (changes.isOpen && isPast(d.startDate)) fail(409, 'Past departures cannot be reopened.')
            d.isOpen = Boolean(changes.isOpen)
          }
          return d
        }),
      )
    : http.patch(`/partner/packages/${packageId}/departures/${depId}`, changes)

export const deleteDeparture = (packageId, depId) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['partner'], db)
          const p = ownPackage(db, user, packageId)
          if (db.bookings.some((b) => b.package === packageId && b.departureId === depId && b.status !== 'cancelled'))
            fail(409, 'This departure has bookings. Close it instead of deleting it.')
          p.departures = p.departures.filter((d) => d.id !== depId)
          return { message: 'Departure deleted.' }
        }),
      )
    : http.del(`/partner/packages/${packageId}/departures/${depId}`)

// --- Analytics ------------------------------------------------------------

const monthKey = (iso) => iso.slice(0, 7)
export const lastMonths = (n) => {
  const out = []
  const d = new Date()
  d.setDate(1)
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1)
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export const getPartnerStats = () =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['partner'])
        const own = db.packages.filter((p) => p.partner === user._id)
        const ownIds = own.map((p) => p._id)
        const bookings = db.bookings.filter((b) => ownIds.includes(b.package) && b.status !== 'pending_payment')
        const earning = bookings.filter((b) => ['requested', 'confirmed', 'completed', 'cancellation_requested'].includes(b.status))
        const months = lastMonths(6)
        const ratings = own.map((p) => ratingFor(db, p._id)).filter((r) => r.rating)
        const upcoming = own
          .filter((p) => p.status === 'published')
          .flatMap((p) => p.departures.filter((d) => !isPast(d.startDate)).map((d) => ({ ...d, seatsLeft: seatsLeft(d), packageId: p._id, packageTitle: p.title })))
          .sort((a, b) => a.startDate.localeCompare(b.startDate))
          .slice(0, 5)
        return {
          packages: { published: own.filter((p) => p.status === 'published').length, draft: own.filter((p) => p.status === 'draft').length, pending: own.filter((p) => p.status === 'pending_review').length },
          bookings: {
            requested: bookings.filter((b) => b.status === 'requested').length,
            confirmed: bookings.filter((b) => b.status === 'confirmed').length,
            cancellationRequests: bookings.filter((b) => b.status === 'cancellation_requested').length,
            completed: bookings.filter((b) => b.status === 'completed').length,
          },
          revenueMock: earning.reduce((s, b) => s + b.totalAmount, 0),
          averageRating: ratings.length ? Math.round((ratings.reduce((s, r) => s + r.rating, 0) / ratings.length) * 10) / 10 : null,
          bookingsByMonth: months.map((m) => ({ month: m, count: bookings.filter((b) => monthKey(b.createdAt) === m).length, amount: earning.filter((b) => monthKey(b.createdAt) === m).reduce((s, b) => s + b.totalAmount, 0) })),
          revenueByPackage: own
            .map((p) => ({ title: p.title, amount: earning.filter((b) => b.package === p._id).reduce((s, b) => s + b.totalAmount, 0) }))
            .filter((x) => x.amount > 0)
            .sort((a, b) => b.amount - a.amount),
          upcomingDepartures: upcoming,
        }
      })
    : http.get('/partner/stats')

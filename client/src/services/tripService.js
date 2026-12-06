// Trips, itinerary items and expenses (traveller only, own records).
import { USE_MOCK, mock, http, fail, requireRole, logActivity, daysUntil } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { destinationBySlug, tripDays } from '../store/selectors'

const ownTrip = (db, user, id) => {
  const t = db.trips.find((x) => x._id === id && x.traveller === user._id)
  if (!t) fail(404, 'Trip not found.')
  return t
}

function validateTrip(db, v) {
  const errors = {}
  if (!v.title || v.title.trim().length < 3) errors.title = 'Give the trip a name of at least 3 characters.'
  if (!v.destination || !destinationBySlug(db, v.destination)) errors.destination = 'Choose a destination.'
  if (!v.startDate) errors.startDate = 'Choose a start date.'
  if (!v.endDate) errors.endDate = 'Choose an end date.'
  if (v.startDate && v.endDate) {
    if (v.endDate < v.startDate) errors.endDate = 'End date must be on or after the start date.'
    else if (tripDays(v) > 60) errors.endDate = 'Trips can be at most 60 days long.'
  }
  const n = Number(v.travellers)
  if (!Number.isInteger(n) || n < 1 || n > 20) errors.travellers = 'Enter between 1 and 20 travellers.'
  if (v.budget !== '' && v.budget != null && (Number.isNaN(Number(v.budget)) || Number(v.budget) < 0)) errors.budget = 'Budget must be 0 or more.'
  if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
}

const withSummary = (db, t) => {
  const d = destinationBySlug(db, t.destination)
  const spent = db.expenses.filter((e) => e.trip === t._id).reduce((s, e) => s + e.amount, 0)
  const items = db.itineraryItems.filter((i) => i.trip === t._id)
  return {
    ...t,
    destinationInfo: d ? { slug: d.slug, name: d.name, country: d.country, image: d.images[0], coordinates: d.coordinates } : null,
    days: tripDays(t),
    daysUntilStart: daysUntil(t.startDate),
    itemCount: items.length,
    plannedCost: items.reduce((s, i) => s + (Number(i.estimatedCost) || 0), 0),
    spent,
  }
}

export const listTrips = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        const term = (params.q || '').trim().toLowerCase()
        return db.trips
          .filter((t) => t.traveller === user._id)
          .filter((t) => !params.status || t.status === params.status)
          .map((t) => withSummary(db, t))
          .filter((t) => !term || `${t.title} ${t.destinationInfo?.name}`.toLowerCase().includes(term))
          .sort((a, b) => a.startDate.localeCompare(b.startDate))
      })
    : http.get('/trips', params)

export const getTrip = (id) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        const t = ownTrip(db, user, id)
        const items = db.itineraryItems.filter((i) => i.trip === id).sort((a, b) => a.day - b.day || a.order - b.order)
        return { ...withSummary(db, t), items }
      })
    : http.get(`/trips/${id}`)

const cleanTrip = (v) => ({
  title: v.title.trim(),
  destination: v.destination,
  startDate: v.startDate,
  endDate: v.endDate,
  travellers: Number(v.travellers),
  budget: v.budget === '' || v.budget == null ? 0 : Number(v.budget),
  notes: (v.notes || '').trim(),
})

export const createTrip = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          validateTrip(db, values)
          const trip = { _id: uid('t'), traveller: user._id, status: 'planning', booking: null, createdAt: new Date().toISOString(), ...cleanTrip(values) }
          db.trips.push(trip)
          logActivity(db, user._id, `Created trip “${trip.title}”`, `/traveller/trips/${trip._id}`)
          return trip
        }),
      )
    : http.post('/trips', values)

export const updateTrip = (id, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const t = ownTrip(db, user, id)
          const next = { ...t, ...cleanTrip({ ...t, ...values }) }
          validateTrip(db, next)
          const days = tripDays(next)
          const stranded = db.itineraryItems.filter((i) => i.trip === id && i.day > days)
          if (stranded.length) {
            fail(400, `The new dates remove days that still have ${stranded.length} itinerary ${stranded.length === 1 ? 'item' : 'items'}. Move or delete them first.`, {
              endDate: 'Shortening the trip would remove planned days.',
            })
          }
          if (values.status && ['planning', 'booked', 'completed', 'cancelled'].includes(values.status)) next.status = values.status
          Object.assign(t, next)
          logActivity(db, user._id, `Updated trip “${t.title}”`, `/traveller/trips/${id}`)
          return t
        }),
      )
    : http.patch(`/trips/${id}`, values)

export const deleteTrip = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const t = ownTrip(db, user, id)
          db.trips = db.trips.filter((x) => x._id !== id)
          db.itineraryItems = db.itineraryItems.filter((i) => i.trip !== id)
          db.expenses = db.expenses.filter((e) => e.trip !== id)
          logActivity(db, user._id, `Deleted trip “${t.title}”`)
          return { message: 'Trip deleted.' }
        }),
      )
    : http.del(`/trips/${id}`)

/**
 * Turn a booking into a trip plan: dates, travellers and the package's
 * day-by-day plan become an editable itinerary. Returns the existing trip
 * if this booking already has one.
 */
export const createTripFromBooking = (bookingId) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const b = db.bookings.find((x) => x._id === bookingId && x.traveller === user._id)
          if (!b) fail(404, 'Booking not found.')
          const existing = db.trips.find((t) => t.booking === b._id && t.traveller === user._id)
          if (existing) return existing
          if (!['requested', 'confirmed', 'completed'].includes(b.status)) fail(409, 'Only paid bookings can be turned into a trip plan.')
          const pkg = db.packages.find((p) => p._id === b.package)
          const end = new Date(b.departureDate)
          end.setDate(end.getDate() + pkg.durationDays - 1)
          const trip = {
            _id: uid('t'),
            traveller: user._id,
            title: pkg.title,
            destination: pkg.destinationSlug,
            startDate: b.departureDate,
            endDate: end.toISOString().slice(0, 10),
            travellers: b.travellersCount,
            budget: b.totalAmount,
            notes: `Booked package, reference ${b.reference}.`,
            status: b.status === 'completed' ? 'completed' : 'booked',
            booking: b._id,
            createdAt: new Date().toISOString(),
          }
          db.trips.push(trip)
          pkg.itinerary.forEach((d) =>
            db.itineraryItems.push({ _id: uid('i'), trip: trip._id, day: d.day, order: 0, title: d.title, type: 'activity', location: null, startTime: '', durationMinutes: null, estimatedCost: 0, notes: d.description || '' }),
          )
          db.expenses.push({ _id: uid('e'), trip: trip._id, traveller: user._id, title: `${pkg.title} (package, demo payment)`, category: 'stay', amount: b.totalAmount, date: (b.payment?.paidAt || b.createdAt).slice(0, 10), notes: '', createdAt: new Date().toISOString() })
          logActivity(db, user._id, `Created trip plan from booking ${b.reference}`, `/traveller/trips/${trip._id}`)
          return trip
        }),
      )
    : http.post(`/trips/from-booking/${bookingId}`)

// --- Itinerary -------------------------------------------------------

const ITEM_TYPES = ['activity', 'food', 'stay', 'transport', 'sightseeing', 'other']

function validateItem(trip, v) {
  const errors = {}
  if (!v.title || v.title.trim().length < 2) errors.title = 'Enter a title of at least 2 characters.'
  const day = Number(v.day)
  if (!Number.isInteger(day) || day < 1 || day > tripDays(trip)) errors.day = `Choose a day between 1 and ${tripDays(trip)}.`
  if (v.type && !ITEM_TYPES.includes(v.type)) errors.type = 'Choose a type.'
  if (v.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.startTime)) errors.startTime = 'Use 24-hour time, like 09:30.'
  if (v.estimatedCost !== '' && v.estimatedCost != null && (Number.isNaN(Number(v.estimatedCost)) || Number(v.estimatedCost) < 0))
    errors.estimatedCost = 'Cost must be 0 or more.'
  const lat = v.location?.lat
  const lng = v.location?.lng
  if ((lat !== '' && lat != null) || (lng !== '' && lng != null)) {
    if (Number.isNaN(Number(lat)) || Math.abs(Number(lat)) > 90) errors.lat = 'Latitude must be between −90 and 90.'
    if (Number.isNaN(Number(lng)) || Math.abs(Number(lng)) > 180) errors.lng = 'Longitude must be between −180 and 180.'
  }
  if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
}

const cleanItem = (v) => {
  const hasCoords = v.location?.lat !== '' && v.location?.lat != null && v.location?.lng !== '' && v.location?.lng != null
  const name = (v.location?.name || '').trim()
  return {
    title: v.title.trim(),
    day: Number(v.day),
    type: v.type || 'activity',
    startTime: v.startTime || '',
    durationMinutes: v.durationMinutes ? Number(v.durationMinutes) : null,
    estimatedCost: v.estimatedCost === '' || v.estimatedCost == null ? 0 : Number(v.estimatedCost),
    notes: (v.notes || '').trim(),
    location: name || hasCoords ? { name, lat: hasCoords ? Number(v.location.lat) : null, lng: hasCoords ? Number(v.location.lng) : null } : null,
  }
}

const renumber = (db, tripId, day) =>
  db.itineraryItems
    .filter((i) => i.trip === tripId && i.day === day)
    .sort((a, b) => a.order - b.order)
    .forEach((i, idx) => (i.order = idx))

export const addItineraryItem = (tripId, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const trip = ownTrip(db, user, tripId)
          validateItem(trip, values)
          const data = cleanItem(values)
          const order = db.itineraryItems.filter((i) => i.trip === tripId && i.day === data.day).length
          const item = { _id: uid('i'), trip: tripId, order, ...data }
          db.itineraryItems.push(item)
          return item
        }),
      )
    : http.post(`/trips/${tripId}/items`, values)

export const updateItineraryItem = (tripId, itemId, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          const trip = ownTrip(db, user, tripId)
          const item = db.itineraryItems.find((i) => i._id === itemId && i.trip === tripId)
          if (!item) fail(404, 'Itinerary item not found.')
          validateItem(trip, values)
          const data = cleanItem(values)
          const oldDay = item.day
          if (data.day !== oldDay) item.order = db.itineraryItems.filter((i) => i.trip === tripId && i.day === data.day).length
          Object.assign(item, data)
          if (data.day !== oldDay) renumber(db, tripId, oldDay)
          return item
        }),
      )
    : http.patch(`/trips/${tripId}/items/${itemId}`, values)

export const deleteItineraryItem = (tripId, itemId) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          ownTrip(db, user, tripId)
          const item = db.itineraryItems.find((i) => i._id === itemId && i.trip === tripId)
          if (!item) fail(404, 'Itinerary item not found.')
          db.itineraryItems = db.itineraryItems.filter((i) => i._id !== itemId)
          renumber(db, tripId, item.day)
          return { message: 'Item deleted.' }
        }),
      )
    : http.del(`/trips/${tripId}/items/${itemId}`)

export const reorderItinerary = (tripId, day, orderedIds) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          ownTrip(db, user, tripId)
          const dayItems = db.itineraryItems.filter((i) => i.trip === tripId && i.day === day)
          if (dayItems.length !== orderedIds.length || !dayItems.every((i) => orderedIds.includes(i._id))) {
            fail(400, 'The new order does not match the items on this day. Refresh and try again.')
          }
          orderedIds.forEach((id, idx) => (dayItems.find((i) => i._id === id).order = idx))
          return { message: 'Order saved.' }
        }),
      0)
    : http.put(`/trips/${tripId}/items/reorder`, { day, orderedIds })

// --- Expenses --------------------------------------------------------

export const EXPENSE_CATEGORIES = ['stay', 'transport', 'food', 'activities', 'shopping', 'other']

function validateExpense(v) {
  const errors = {}
  if (!v.title || v.title.trim().length < 2) errors.title = 'Enter what the expense was for.'
  if (!EXPENSE_CATEGORIES.includes(v.category)) errors.category = 'Choose a category.'
  if (!(Number(v.amount) > 0)) errors.amount = 'Amount must be more than 0.'
  if (!v.date) errors.date = 'Choose a date.'
  if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
}

export const listExpenses = (tripId) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const user = requireRole(['traveller'])
        const trip = ownTrip(db, user, tripId)
        const items = db.expenses.filter((e) => e.trip === tripId).sort((a, b) => b.date.localeCompare(a.date))
        const spent = items.reduce((s, e) => s + e.amount, 0)
        const byCategory = EXPENSE_CATEGORIES.map((c) => ({ category: c, total: items.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) }))
        return { items, summary: { budget: trip.budget || 0, spent, remaining: (trip.budget || 0) - spent, byCategory } }
      })
    : http.list(`/trips/${tripId}/expenses`)

const cleanExpense = (v) => ({ title: v.title.trim(), category: v.category, amount: Math.round(Number(v.amount)), date: v.date, notes: (v.notes || '').trim() })

export const addExpense = (tripId, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          ownTrip(db, user, tripId)
          validateExpense(values)
          const e = { _id: uid('e'), trip: tripId, traveller: user._id, createdAt: new Date().toISOString(), ...cleanExpense(values) }
          db.expenses.push(e)
          return e
        }),
      )
    : http.post(`/trips/${tripId}/expenses`, values)

export const updateExpense = (tripId, id, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          ownTrip(db, user, tripId)
          const e = db.expenses.find((x) => x._id === id && x.trip === tripId)
          if (!e) fail(404, 'Expense not found.')
          validateExpense(values)
          Object.assign(e, cleanExpense(values))
          return e
        }),
      )
    : http.patch(`/trips/${tripId}/expenses/${id}`, values)

export const deleteExpense = (tripId, id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const user = requireRole(['traveller'], db)
          ownTrip(db, user, tripId)
          if (!db.expenses.some((x) => x._id === id && x.trip === tripId)) fail(404, 'Expense not found.')
          db.expenses = db.expenses.filter((x) => x._id !== id)
          return { message: 'Expense deleted.' }
        }),
      )
    : http.del(`/trips/${tripId}/expenses/${id}`)

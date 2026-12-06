// Traveller trip planner: trips, day-by-day itinerary items and expenses.
// Every query filters by `traveller: req.user._id` — travellers only ever reach their own trips.
import mongoose from 'mongoose'
import Trip from '../models/Trip.js'
import ItineraryItem from '../models/ItineraryItem.js'
import Expense from '../models/Expense.js'
import Destination from '../models/Destination.js'
import Booking from '../models/Booking.js'
import Package from '../models/Package.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { logActivity } from '../utils/notify.js'
import { presentTrip } from '../utils/presenters.js'
import { tripLength, addDays } from '../utils/dates.js'
import { searchRegex } from '../utils/pagination.js'
import { ITEM_TYPES, EXPENSE_CATEGORIES, TRIP_STATUSES } from '../utils/constants.js'
import { text, lengthOf, isDateOnly, isIntBetween, isBlank, isNonNegative, isTime } from '../utils/validators.js'

const DESTINATION_FIELDS = 'slug name country images coordinates'

/** The signed-in traveller's trip, or 404 (also when it belongs to someone else). */
async function findOwnTrip(req, id) {
  const trip = await Trip.findOne({ _id: id, traveller: req.user._id }).populate('destination', DESTINATION_FIELDS)
  if (!trip) throw httpError(404, 'Trip not found.')
  return trip
}

/** Item count, planned cost and money spent for each trip id. */
async function tripTotals(tripIds) {
  const [items, expenses] = await Promise.all([
    ItineraryItem.aggregate([
      { $match: { trip: { $in: tripIds } } },
      { $group: { _id: '$trip', itemCount: { $sum: 1 }, plannedCost: { $sum: '$estimatedCost' } } },
    ]),
    Expense.aggregate([{ $match: { trip: { $in: tripIds } } }, { $group: { _id: '$trip', spent: { $sum: '$amount' } } }]),
  ])
  const totals = new Map(tripIds.map((id) => [String(id), { itemCount: 0, plannedCost: 0, spent: 0 }]))
  items.forEach((i) => Object.assign(totals.get(String(i._id)), { itemCount: i.itemCount, plannedCost: i.plannedCost }))
  expenses.forEach((e) => (totals.get(String(e._id)).spent = e.spent))
  return totals
}

async function presentOne(trip) {
  const totals = await tripTotals([trip._id])
  return presentTrip(trip, totals.get(String(trip._id)))
}

/** Validate trip fields. Returns the destination document. */
async function validateTrip(v) {
  const errors = {}
  if (lengthOf(v.title) < 3 || lengthOf(v.title) > 100) errors.title = 'Give the trip a name of at least 3 characters.'
  const destination = v.destination ? await Destination.findOne({ slug: v.destination }) : null
  if (!destination) errors.destination = 'Choose a destination.'
  if (!isDateOnly(v.startDate)) errors.startDate = 'Choose a start date.'
  if (!isDateOnly(v.endDate)) errors.endDate = 'Choose an end date.'
  if (isDateOnly(v.startDate) && isDateOnly(v.endDate)) {
    if (v.endDate < v.startDate) errors.endDate = 'End date must be on or after the start date.'
    else if (tripLength(v.startDate, v.endDate) > 60) errors.endDate = 'Trips can be at most 60 days long.'
  }
  if (!isIntBetween(v.travellers, 1, 20)) errors.travellers = 'Enter between 1 and 20 travellers.'
  if (!isBlank(v.budget) && !isNonNegative(v.budget)) errors.budget = 'Budget must be 0 or more.'
  if (lengthOf(v.notes) > 2000) errors.notes = 'Keep notes under 2000 characters.'
  throwIfErrors(errors)
  return destination
}

const cleanTrip = (v, destination) => ({
  title: text(v.title),
  destination: destination._id,
  startDate: v.startDate,
  endDate: v.endDate,
  travellers: Number(v.travellers),
  budget: isBlank(v.budget) ? 0 : Number(v.budget),
  notes: text(v.notes),
})

// GET /api/trips?status=&q=
export async function listTrips(req, res) {
  const filter = { traveller: req.user._id }
  if (req.query.status) filter.status = req.query.status
  const trips = await Trip.find(filter).sort({ startDate: 1 }).populate('destination', DESTINATION_FIELDS)

  const totals = await tripTotals(trips.map((t) => t._id))
  let items = trips.map((t) => presentTrip(t, totals.get(String(t._id))))

  const term = searchRegex(req.query.q)
  if (term) items = items.filter((t) => term.test(`${t.title} ${t.destinationInfo?.name || ''}`))
  res.json({ data: items })
}

// GET /api/trips/:id — trip plus its itinerary items
export async function getTrip(req, res) {
  const trip = await findOwnTrip(req, req.params.id)
  const items = await ItineraryItem.find({ trip: trip._id }).sort({ day: 1, order: 1 })
  res.json({ data: { ...(await presentOne(trip)), items } })
}

// POST /api/trips
export async function createTrip(req, res) {
  const destination = await validateTrip(req.body)
  const trip = await Trip.create({ ...cleanTrip(req.body, destination), traveller: req.user._id, status: 'planning' })
  await trip.populate('destination', DESTINATION_FIELDS)
  await logActivity(req.user._id, `Created trip “${trip.title}”`, `/traveller/trips/${trip._id}`)
  res.status(201).json({ data: await presentOne(trip) })
}

// PATCH /api/trips/:id — partial updates are merged with the current values, then validated
export async function updateTrip(req, res) {
  const trip = await findOwnTrip(req, req.params.id)
  const current = {
    title: trip.title,
    destination: trip.destination?.slug,
    startDate: trip.startDate,
    endDate: trip.endDate,
    travellers: trip.travellers,
    budget: trip.budget,
    notes: trip.notes,
  }
  const next = { ...current, ...req.body }
  const destination = await validateTrip(next)

  // Shortening the trip must not leave itinerary items on days that no longer exist.
  const days = tripLength(next.startDate, next.endDate)
  const stranded = await ItineraryItem.countDocuments({ trip: trip._id, day: { $gt: days } })
  if (stranded) {
    throw httpError(400, `The new dates remove days that still have ${stranded} itinerary ${stranded === 1 ? 'item' : 'items'}. Move or delete them first.`, {
      endDate: 'Shortening the trip would remove planned days.',
    })
  }

  trip.set(cleanTrip(next, destination))
  if (req.body.status) {
    if (!TRIP_STATUSES.includes(req.body.status)) throw httpError(400, 'Unknown trip status.', { status: 'Choose a valid status.' })
    trip.status = req.body.status
  }
  await trip.save()
  await trip.populate('destination', DESTINATION_FIELDS)
  await logActivity(req.user._id, `Updated trip “${trip.title}”`, `/traveller/trips/${trip._id}`)
  res.json({ data: await presentOne(trip) })
}

// DELETE /api/trips/:id — also deletes its itinerary items and expenses
export async function deleteTrip(req, res) {
  const trip = await findOwnTrip(req, req.params.id)
  await Promise.all([ItineraryItem.deleteMany({ trip: trip._id }), Expense.deleteMany({ trip: trip._id }), trip.deleteOne()])
  await logActivity(req.user._id, `Deleted trip “${trip.title}”`)
  res.json({ message: 'Trip deleted.' })
}

// POST /api/trips/from-booking/:bookingId
// Turns a paid booking into an editable trip: dates, travellers, the package's day plan and its cost.
export async function createTripFromBooking(req, res) {
  const booking = await Booking.findOne({ _id: req.params.bookingId, traveller: req.user._id })
  if (!booking) throw httpError(404, 'Booking not found.')

  const existing = await Trip.findOne({ booking: booking._id, traveller: req.user._id }).populate('destination', DESTINATION_FIELDS)
  if (existing) return res.json({ data: await presentOne(existing) })

  if (!['requested', 'confirmed', 'completed'].includes(booking.status)) {
    throw httpError(409, 'Only paid bookings can be turned into a trip plan.')
  }
  const pkg = await Package.findById(booking.package)
  if (!pkg) throw httpError(404, 'The package for this booking no longer exists.')

  const trip = await Trip.create({
    traveller: req.user._id,
    title: pkg.title,
    destination: pkg.destination,
    startDate: booking.departureDate,
    endDate: addDays(booking.departureDate, pkg.durationDays - 1),
    travellers: booking.travellersCount,
    budget: booking.totalAmount,
    notes: `Booked package, reference ${booking.reference}.`,
    status: booking.status === 'completed' ? 'completed' : 'booked',
    booking: booking._id,
  })

  await ItineraryItem.insertMany(
    pkg.itinerary.map((d) => ({ trip: trip._id, day: d.day, order: 0, title: d.title, type: 'activity', notes: d.description || '' })),
  )
  await Expense.create({
    trip: trip._id,
    traveller: req.user._id,
    title: `${pkg.title} (package, demo payment)`,
    category: 'stay',
    amount: booking.totalAmount,
    date: (booking.payment?.paidAt || booking.createdAt).toISOString().slice(0, 10),
  })

  await trip.populate('destination', DESTINATION_FIELDS)
  await logActivity(req.user._id, `Created trip plan from booking ${booking.reference}`, `/traveller/trips/${trip._id}`)
  res.status(201).json({ data: await presentOne(trip) })
}

// --- Itinerary items ------------------------------------------------------------

function validateItem(trip, v) {
  const errors = {}
  const days = tripLength(trip.startDate, trip.endDate)
  if (lengthOf(v.title) < 2 || lengthOf(v.title) > 100) errors.title = 'Enter a title of at least 2 characters.'
  if (!isIntBetween(v.day, 1, days)) errors.day = `Choose a day between 1 and ${days}.`
  if (v.type && !ITEM_TYPES.includes(v.type)) errors.type = 'Choose a type.'
  if (v.startTime && !isTime(v.startTime)) errors.startTime = 'Use 24-hour time, like 09:30.'
  if (!isBlank(v.estimatedCost) && !isNonNegative(v.estimatedCost)) errors.estimatedCost = 'Cost must be 0 or more.'
  if (!isBlank(v.durationMinutes) && !isIntBetween(v.durationMinutes, 0, 1440)) errors.durationMinutes = 'Enter 0 to 1440 minutes.'
  const lat = v.location?.lat
  const lng = v.location?.lng
  if (!isBlank(lat) || !isBlank(lng)) {
    if (isBlank(lat) || Number.isNaN(Number(lat)) || Math.abs(Number(lat)) > 90) errors.lat = 'Latitude must be between −90 and 90.'
    if (isBlank(lng) || Number.isNaN(Number(lng)) || Math.abs(Number(lng)) > 180) errors.lng = 'Longitude must be between −180 and 180.'
  }
  throwIfErrors(errors)
}

function cleanItem(v) {
  const hasCoords = !isBlank(v.location?.lat) && !isBlank(v.location?.lng)
  const name = text(v.location?.name)
  return {
    title: text(v.title),
    day: Number(v.day),
    type: v.type || 'activity',
    startTime: v.startTime || '',
    durationMinutes: isBlank(v.durationMinutes) ? null : Number(v.durationMinutes),
    estimatedCost: isBlank(v.estimatedCost) ? 0 : Number(v.estimatedCost),
    notes: text(v.notes),
    location: name || hasCoords ? { name, lat: hasCoords ? Number(v.location.lat) : null, lng: hasCoords ? Number(v.location.lng) : null } : null,
  }
}

/** Renumber a day's items 0, 1, 2… after one is moved away or deleted. */
async function renumberDay(tripId, day) {
  const items = await ItineraryItem.find({ trip: tripId, day }).sort({ order: 1 })
  await Promise.all(items.map((item, index) => (item.order === index ? null : ItineraryItem.updateOne({ _id: item._id }, { order: index }))))
}

// GET /api/trips/:tripId/items
export async function listItems(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const items = await ItineraryItem.find({ trip: trip._id }).sort({ day: 1, order: 1 })
  res.json({ data: items })
}

// POST /api/trips/:tripId/items — added at the end of its day
export async function addItem(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  validateItem(trip, req.body)
  const data = cleanItem(req.body)
  const order = await ItineraryItem.countDocuments({ trip: trip._id, day: data.day })
  const item = await ItineraryItem.create({ ...data, trip: trip._id, order })
  res.status(201).json({ data: item })
}

// PATCH /api/trips/:tripId/items/:itemId — may move the item to another day
export async function updateItem(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const item = await ItineraryItem.findOne({ _id: req.params.itemId, trip: trip._id })
  if (!item) throw httpError(404, 'Itinerary item not found.')

  const merged = { ...item.toObject(), ...req.body }
  validateItem(trip, merged)
  const data = cleanItem(merged)

  const oldDay = item.day
  if (data.day !== oldDay) data.order = await ItineraryItem.countDocuments({ trip: trip._id, day: data.day })
  item.set(data)
  await item.save()
  if (data.day !== oldDay) await renumberDay(trip._id, oldDay)
  res.json({ data: item })
}

// DELETE /api/trips/:tripId/items/:itemId
export async function deleteItem(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const item = await ItineraryItem.findOneAndDelete({ _id: req.params.itemId, trip: trip._id })
  if (!item) throw httpError(404, 'Itinerary item not found.')
  await renumberDay(trip._id, item.day)
  res.json({ message: 'Item deleted.' })
}

// PUT /api/trips/:tripId/items/reorder  { day, orderedIds: [...] }
// The list must contain exactly the items on that day; each gets its new position in one bulk write.
export async function reorderItems(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const day = Number(req.body.day)
  const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds.map(String) : []

  const dayItems = await ItineraryItem.find({ trip: trip._id, day }).select('_id')
  const currentIds = dayItems.map((i) => String(i._id))
  const sameSet = currentIds.length === orderedIds.length && currentIds.every((id) => orderedIds.includes(id))
  if (!sameSet) throw httpError(400, 'The new order does not match the items on this day. Refresh and try again.')

  await ItineraryItem.bulkWrite(
    orderedIds.map((id, index) => ({ updateOne: { filter: { _id: new mongoose.Types.ObjectId(id), trip: trip._id }, update: { order: index } } })),
  )
  res.json({ message: 'Order saved.' })
}

// --- Expenses -------------------------------------------------------------------

function validateExpense(v) {
  const errors = {}
  if (lengthOf(v.title) < 2 || lengthOf(v.title) > 80) errors.title = 'Enter what the expense was for.'
  if (!EXPENSE_CATEGORIES.includes(v.category)) errors.category = 'Choose a category.'
  if (!(Number(v.amount) > 0)) errors.amount = 'Amount must be more than 0.'
  if (!isDateOnly(v.date)) errors.date = 'Choose a date.'
  throwIfErrors(errors)
}

const cleanExpense = (v) => ({
  title: text(v.title),
  category: v.category,
  amount: Math.round(Number(v.amount)),
  date: v.date,
  notes: text(v.notes),
})

// GET /api/trips/:tripId/expenses — list plus a budget summary
export async function listExpenses(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const expenses = await Expense.find({ trip: trip._id }).sort({ date: -1, createdAt: -1 })
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0)
  const byCategory = EXPENSE_CATEGORIES.map((category) => ({
    category,
    total: expenses.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0),
  }))
  const budget = trip.budget || 0
  res.json({
    data: expenses,
    page: 1,
    totalPages: 1,
    total: expenses.length,
    summary: { budget, spent, remaining: budget - spent, byCategory },
  })
}

// POST /api/trips/:tripId/expenses
export async function addExpense(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  validateExpense(req.body)
  const expense = await Expense.create({ ...cleanExpense(req.body), trip: trip._id, traveller: req.user._id })
  res.status(201).json({ data: expense })
}

// PATCH /api/trips/:tripId/expenses/:expenseId
export async function updateExpense(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const expense = await Expense.findOne({ _id: req.params.expenseId, trip: trip._id })
  if (!expense) throw httpError(404, 'Expense not found.')
  const merged = { ...expense.toObject(), ...req.body }
  validateExpense(merged)
  expense.set(cleanExpense(merged))
  await expense.save()
  res.json({ data: expense })
}

// DELETE /api/trips/:tripId/expenses/:expenseId
export async function deleteExpense(req, res) {
  const trip = await findOwnTrip(req, req.params.tripId)
  const expense = await Expense.findOneAndDelete({ _id: req.params.expenseId, trip: trip._id })
  if (!expense) throw httpError(404, 'Expense not found.')
  res.json({ message: 'Expense deleted.' })
}

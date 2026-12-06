import Destination from '../models/Destination.js'
import Package from '../models/Package.js'
import Trip from '../models/Trip.js'
import SavedItem from '../models/SavedItem.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { logActivity } from '../utils/notify.js'
import slugify from '../utils/slugify.js'
import { paginateArray, sendList, searchRegex } from '../utils/pagination.js'
import { destinationStats, presentDestination } from '../utils/presenters.js'
import { CATEGORIES, CONTINENTS } from '../utils/constants.js'
import { text, lengthOf, cleanList, isBlank, isNonNegative } from '../utils/validators.js'

// Sort options for the public list (startingPrice and rating are computed, so we sort in JavaScript).
const SORTS = {
  featured: (a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name),
  'price-asc': (a, b) => (a.startingPrice ?? Infinity) - (b.startingPrice ?? Infinity),
  'price-desc': (a, b) => (b.startingPrice ?? 0) - (a.startingPrice ?? 0),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  name: (a, b) => a.name.localeCompare(b.name),
}

/** Add startingPrice, packageCount and rating to a list of destination documents. */
async function withStats(destinations) {
  const stats = await destinationStats(destinations.map((d) => d._id))
  return destinations.map((d) => presentDestination(d, stats))
}

// GET /api/destinations?q=&category=&continent=&month=&featured=&sort=&page=&limit=
export async function listDestinations(req, res) {
  const { q, category, continent, month, featured, sort } = req.query
  const filter = { isActive: true }
  const term = searchRegex(q)
  if (term) filter.$or = [{ name: term }, { country: term }, { continent: term }, { tagline: term }]
  if (category) filter.categories = category
  if (continent) filter.continent = continent
  if (month) {
    const m = Number(month)
    if (!Number.isInteger(m) || m < 1 || m > 12) throw httpError(400, 'Month must be a number from 1 to 12.', { month: 'Choose a month.' })
    filter.bestMonths = m
  }
  if (featured === 'true') filter.featured = true

  const destinations = await withStats(await Destination.find(filter))
  destinations.sort(SORTS[sort] || SORTS.featured)

  const page = paginateArray(destinations, req.query, 9)
  sendList(res, page.items, page)
}

// GET /api/destinations/suggest?q=kyo — up to 6 quick matches for the search box
export async function suggestDestinations(req, res) {
  const term = searchRegex(req.query.q)
  const filter = { isActive: true }
  if (term) filter.$or = [{ name: term }, { country: term }, { continent: term }]
  const items = await Destination.find(filter).select('name slug country').sort({ featured: -1, name: 1 }).limit(6)
  res.json({ data: items })
}

// GET /api/destinations/recommended (traveller) — rule-based: matches the user's interests, excluding saved ones
export async function recommendDestinations(req, res) {
  const interests = req.user.interests || []
  const saved = await SavedItem.find({ user: req.user._id, itemType: 'destination' }).select('item')
  const savedIds = saved.map((s) => String(s.item))

  const candidates = (await Destination.find({ isActive: true }))
    .filter((d) => !savedIds.includes(String(d._id)))
    .map((d) => ({ d, matched: d.categories.filter((c) => interests.includes(c)) }))
    .map((x) => ({ ...x, score: x.matched.length + (x.d.featured ? 0.5 : 0) }))
    .filter((x) => !interests.length || x.matched.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)

  const stats = await destinationStats(candidates.map((x) => x.d._id))
  res.json({ data: candidates.map((x) => ({ ...presentDestination(x.d, stats), matched: x.matched })) })
}

// GET /api/destinations/:slug
export async function getDestination(req, res) {
  const destination = await Destination.findOne({ slug: req.params.slug, isActive: true })
  if (!destination) throw httpError(404, 'Destination not found.')
  const [data] = await withStats([destination])
  res.json({ data })
}

// --- Admin ------------------------------------------------------------------

async function validateDestination(v, currentId) {
  const errors = {}
  if (lengthOf(v.name) < 2 || lengthOf(v.name) > 80) errors.name = 'Name must be 2 to 80 characters.'
  else if (await Destination.exists({ slug: slugify(v.name), _id: { $ne: currentId } })) errors.name = 'A destination with this name already exists.'
  if (lengthOf(v.country) < 2) errors.country = 'Enter the country.'
  if (!CONTINENTS.includes(v.continent)) errors.continent = 'Choose a region.'
  if (!Array.isArray(v.categories) || !v.categories.length || !v.categories.every((c) => CATEGORIES.includes(c))) {
    errors.categories = 'Choose at least one category.'
  }
  if (lengthOf(v.tagline) < 5 || lengthOf(v.tagline) > 120) errors.tagline = 'Tagline must be 5 to 120 characters.'
  if (lengthOf(v.description) < 50 || lengthOf(v.description) > 2000) errors.description = 'Description must be 50 to 2000 characters.'
  if (lengthOf(v.bestSeason) < 3) errors.bestSeason = 'Describe the best season.'
  if (!Array.isArray(v.bestMonths) || !v.bestMonths.length || !v.bestMonths.every((m) => Number(m) >= 1 && Number(m) <= 12)) {
    errors.bestMonths = 'Choose at least one good month.'
  }
  if (!Array.isArray(v.images) || !v.images.length) errors.images = 'Choose at least one photo.'
  const lat = Number(v.coordinates?.lat)
  const lng = Number(v.coordinates?.lng)
  if (isBlank(v.coordinates?.lat) || Number.isNaN(lat) || Math.abs(lat) > 90) errors.lat = 'Latitude must be between −90 and 90.'
  if (isBlank(v.coordinates?.lng) || Number.isNaN(lng) || Math.abs(lng) > 180) errors.lng = 'Longitude must be between −180 and 180.'
  if (!isBlank(v.startingPrice) && !isNonNegative(v.startingPrice)) errors.startingPrice = 'Price must be 0 or more.'
  throwIfErrors(errors)
}

/** Only the fields an admin may set, cleaned. */
const cleanDestination = (v) => ({
  name: text(v.name),
  slug: slugify(v.name),
  country: text(v.country),
  continent: v.continent,
  categories: v.categories,
  tagline: text(v.tagline),
  description: text(v.description),
  highlights: cleanList(v.highlights).slice(0, 10),
  bestSeason: text(v.bestSeason),
  bestMonths: [...new Set(v.bestMonths.map(Number))].sort((a, b) => a - b),
  idealDuration: text(v.idealDuration),
  startingPrice: isBlank(v.startingPrice) ? null : Number(v.startingPrice),
  images: v.images.slice(0, 8),
  coordinates: { lat: Number(v.coordinates.lat), lng: Number(v.coordinates.lng) },
  language: text(v.language),
  currency: text(v.currency),
  featured: Boolean(v.featured),
  isActive: v.isActive !== false,
})

// GET /api/admin/destinations?q=&active=&page=
export async function adminListDestinations(req, res) {
  const filter = {}
  const term = searchRegex(req.query.q)
  if (term) filter.$or = [{ name: term }, { country: term }]
  if (req.query.active === 'true' || req.query.active === 'false') filter.isActive = req.query.active === 'true'

  const destinations = await withStats(await Destination.find(filter).sort({ name: 1 }))
  const page = paginateArray(destinations, req.query, 10)
  sendList(res, page.items, page)
}

// GET /api/admin/destinations/:id
export async function adminGetDestination(req, res) {
  const destination = await Destination.findById(req.params.id)
  if (!destination) throw httpError(404, 'Destination not found.')
  res.json({ data: destination })
}

// POST /api/destinations (admin)
export async function createDestination(req, res) {
  await validateDestination(req.body)
  const destination = await Destination.create(cleanDestination(req.body))
  await logActivity(req.user._id, `Added destination ${destination.name}`, '/admin/destinations')
  res.status(201).json({ data: destination })
}

// PATCH /api/destinations/:id (admin) — full edit, or a partial change such as { isActive: false }
export async function updateDestination(req, res) {
  const destination = await Destination.findById(req.params.id)
  if (!destination) throw httpError(404, 'Destination not found.')

  // Merge the change into the current values, then validate the result as a whole.
  const merged = { ...destination.toObject(), ...req.body }
  await validateDestination(merged, destination._id)
  destination.set(cleanDestination(merged))
  await destination.save()

  const action = Object.keys(req.body).length === 1 && 'isActive' in req.body
    ? `${destination.isActive ? 'Activated' : 'Deactivated'} destination ${destination.name}`
    : `Updated destination ${destination.name}`
  await logActivity(req.user._id, action, '/admin/destinations')
  res.json({ data: destination })
}

// DELETE /api/destinations/:id (admin) — blocked while packages or trips use it
export async function deleteDestination(req, res) {
  const destination = await Destination.findById(req.params.id)
  if (!destination) throw httpError(404, 'Destination not found.')

  const linked = (await Package.countDocuments({ destination: destination._id })) + (await Trip.countDocuments({ destination: destination._id }))
  if (linked) throw httpError(409, `${destination.name} is used by ${linked} packages or trips. Deactivate it instead.`)

  await SavedItem.deleteMany({ itemType: 'destination', item: destination._id })
  await destination.deleteOne()
  await logActivity(req.user._id, `Deleted destination ${destination.name}`, '/admin/destinations')
  res.json({ message: 'Destination deleted.' })
}

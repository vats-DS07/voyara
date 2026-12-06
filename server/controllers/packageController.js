// Public package catalogue: list, detail and approved reviews.
import Package from '../models/Package.js'
import Destination from '../models/Destination.js'
import Review from '../models/Review.js'
import httpError from '../utils/httpError.js'
import { getPaging, sendList, searchRegex } from '../utils/pagination.js'
import { PACKAGE_POPULATE, presentPackage, presentReview } from '../utils/presenters.js'

const SORTS = {
  featured: { featured: -1, createdAt: -1 },
  'price-asc': { pricePerPerson: 1 },
  'price-desc': { pricePerPerson: -1 },
  rating: { rating: -1, reviewCount: -1 },
  duration: { durationDays: 1 },
}

const DURATIONS = {
  short: { $lte: 4 },
  medium: { $gte: 5, $lte: 6 },
  long: { $gte: 7 },
}

// GET /api/packages?q=&destination=&category=&duration=&maxPrice=&featured=&sort=&page=&limit=
export async function listPackages(req, res) {
  const { q, destination, category, duration, maxPrice, featured, sort } = req.query
  const filter = { status: 'published' } // the public only ever sees published packages

  if (destination) {
    const dest = await Destination.findOne({ slug: destination }).select('_id')
    filter.destination = dest ? dest._id : null // unknown slug → no results
  }
  if (category) filter.category = category
  if (DURATIONS[duration]) filter.durationDays = DURATIONS[duration]
  if (maxPrice) {
    const max = Number(maxPrice)
    if (!Number.isFinite(max) || max <= 0) throw httpError(400, 'Maximum price must be a positive number.', { maxPrice: 'Enter a positive number.' })
    filter.pricePerPerson = { $lt: max }
  }
  if (featured === 'true') filter.featured = true

  const term = searchRegex(q)
  if (term) {
    // Match the package text, or the name/country of its destination.
    const matchingDestinations = await Destination.find({ $or: [{ name: term }, { country: term }] }).select('_id')
    filter.$or = [{ title: term }, { summary: term }, { destination: { $in: matchingDestinations.map((d) => d._id) } }]
  }

  const { page, limit, skip } = getPaging(req.query, 9)
  const [packages, total] = await Promise.all([
    Package.find(filter).sort(SORTS[sort] || SORTS.featured).skip(skip).limit(limit).populate(PACKAGE_POPULATE),
    Package.countDocuments(filter),
  ])

  sendList(res, packages.map(presentPackage), { page, limit, total })
}

// GET /api/packages/:slug
export async function getPackage(req, res) {
  const pkg = await Package.findOne({ slug: req.params.slug, status: 'published' }).populate(PACKAGE_POPULATE)
  if (!pkg) throw httpError(404, 'Package not found.')
  res.json({ data: presentPackage(pkg) })
}

// GET /api/packages/:id/reviews — approved reviews, newest first
export async function listPackageReviews(req, res) {
  const filter = { package: req.params.id, status: 'approved' }
  const { page, limit, skip } = getPaging(req.query, 5)
  const [reviews, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('traveller', 'name').populate('package', 'title slug'),
    Review.countDocuments(filter),
  ])
  sendList(res, reviews.map(presentReview), { page, limit, total })
}

// Public catalogue: destinations, packages, package reviews.
import { USE_MOCK, mock, http, fail, paginate } from './http'
import { getDb, commit, uid } from '../store/demoStore'
import { enrichPackage, enrichDestination, destinationBySlug } from '../store/selectors'

const DEST_SORTS = {
  featured: (a, b) => Number(b.featured) - Number(a.featured),
  'price-asc': (a, b) => (a.startingPrice ?? Infinity) - (b.startingPrice ?? Infinity),
  'price-desc': (a, b) => (b.startingPrice ?? 0) - (a.startingPrice ?? 0),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  name: (a, b) => a.name.localeCompare(b.name),
}

export const listDestinations = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const term = (params.q || '').trim().toLowerCase()
        const items = db.destinations
          .filter((d) => d.isActive)
          .map((d) => enrichDestination(db, d))
          .filter((d) => !term || `${d.name} ${d.country} ${d.continent} ${d.tagline}`.toLowerCase().includes(term))
          .filter((d) => !params.category || d.categories.includes(params.category))
          .filter((d) => !params.continent || d.continent === params.continent)
          .filter((d) => !params.month || d.bestMonths.includes(Number(params.month)))
          .filter((d) => !params.featured || d.featured)
          .sort(DEST_SORTS[params.sort] || DEST_SORTS.featured)
        return paginate(items, { page: params.page, limit: params.limit || 9 })
      })
    : http.list('/destinations', params)

export const suggestDestinations = (q) =>
  USE_MOCK
    ? mock(() => {
        const term = q.trim().toLowerCase()
        return getDb()
          .destinations.filter((d) => d.isActive && (!term || `${d.name} ${d.country} ${d.continent}`.toLowerCase().includes(term)))
          .slice(0, 6)
          .map(({ _id, name, slug, country }) => ({ _id, name, slug, country }))
      }, 0)
    : http.get('/destinations/suggest', { q })

export const getDestination = (slug) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const d = destinationBySlug(db, slug)
        if (!d || !d.isActive) fail(404, 'Destination not found.')
        return enrichDestination(db, d)
      })
    : http.get(`/destinations/${slug}`)

const DURATIONS = { short: (d) => d <= 4, medium: (d) => d >= 5 && d <= 6, long: (d) => d >= 7 }
const PKG_SORTS = {
  featured: (a, b) => Number(b.featured) - Number(a.featured),
  'price-asc': (a, b) => a.pricePerPerson - b.pricePerPerson,
  'price-desc': (a, b) => b.pricePerPerson - a.pricePerPerson,
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  duration: (a, b) => a.durationDays - b.durationDays,
}

export const listPackages = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const term = (params.q || '').trim().toLowerCase()
        const items = db.packages
          .filter((p) => p.status === 'published')
          .map((p) => enrichPackage(db, p))
          .filter((p) => !term || `${p.title} ${p.summary} ${p.destination?.name} ${p.destination?.country}`.toLowerCase().includes(term))
          .filter((p) => !params.destination || p.destinationSlug === params.destination)
          .filter((p) => !params.category || p.category === params.category)
          .filter((p) => !params.duration || DURATIONS[params.duration]?.(p.durationDays))
          .filter((p) => !params.maxPrice || p.pricePerPerson < Number(params.maxPrice))
          .filter((p) => !params.featured || p.featured)
          .sort(PKG_SORTS[params.sort] || PKG_SORTS.featured)
        return paginate(items, { page: params.page, limit: params.limit || 9 })
      })
    : http.list('/packages', params)

export const getPackage = (slug) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const p = db.packages.find((x) => x.slug === slug && x.status === 'published')
        if (!p) fail(404, 'Package not found.')
        return enrichPackage(db, p)
      })
    : http.get(`/packages/${slug}`)

export const listPackageReviews = (packageId, params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const items = db.reviews
          .filter((r) => r.package === packageId && r.status === 'approved')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((r) => ({ ...r, authorName: db.users.find((u) => u._id === r.traveller)?.name || 'Traveller' }))
        return paginate(items, { page: params.page, limit: params.limit || 5 })
      })
    : http.list(`/packages/${packageId}/reviews`, params)

/** Rule-based recommendations: interests + saved categories, excluding saved. */
export const recommendDestinations = (interests = [], excludeIds = []) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        const scored = db.destinations
          .filter((d) => d.isActive && !excludeIds.includes(d._id))
          .map((d) => ({ d, score: d.categories.filter((c) => interests.includes(c)).length + (d.featured ? 0.5 : 0) }))
          .filter((x) => !interests.length || x.score >= 1)
          .sort((a, b) => b.score - a.score)
        return scored.slice(0, 3).map(({ d }) => ({ ...enrichDestination(db, d), matched: d.categories.filter((c) => interests.includes(c)) }))
      })
    : http.get('/destinations/recommended')

/** Newsletter sign-up. Preview mode keeps the address in this browser only. */
export const subscribeNewsletter = (email) =>
  USE_MOCK
    ? mock(() => {
        const list = JSON.parse(localStorage.getItem('voyara_newsletter') || '[]')
        const normalized = email.trim().toLowerCase()
        if (!list.includes(normalized)) list.push(normalized)
        localStorage.setItem('voyara_newsletter', JSON.stringify(list))
        return { message: 'Subscribed.' }
      }, 300)
    : http.post('/newsletter', { email })

// Preview mode keeps the message in this browser's demo store; the API stores it in MongoDB.
export const submitContactMessage = (values) =>
  USE_MOCK
    ? mock(() => commit((db) => void db.messages.push({ ...values, _id: uid('m'), createdAt: new Date().toISOString() })) || { message: 'Message sent.' }, 500)
    : http.post('/contact', values)

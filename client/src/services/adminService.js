// Administrator: users, destinations, package moderation, stats, settings.
import { USE_MOCK, mock, http, fail, requireRole, paginate, notify, logActivity, publicUser, slugify } from './http'
import { getDb, commit, uid, resetDemoData } from '../store/demoStore'
import { enrichPackage, enrichDestination } from '../store/selectors'
import { CATEGORIES } from '../data/destinations'
import { lastMonths } from './partnerService'

// --- Users -------------------------------------------------------------

export const listUsers = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const term = (params.q || '').trim().toLowerCase()
        const items = db.users
          .filter((u) => !params.role || u.role === params.role)
          .filter((u) => !params.status || u.status === params.status)
          .filter((u) => !params.unverified || (u.role === 'partner' && !u.partnerProfile?.verified))
          .filter((u) => !term || `${u.name} ${u.email} ${u.partnerProfile?.businessName || ''}`.toLowerCase().includes(term))
          .map((u) => ({
            ...publicUser(u),
            bookingCount: db.bookings.filter((b) => b.traveller === u._id || b.partner === u._id).length,
            packageCount: db.packages.filter((p) => p.partner === u._id).length,
          }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/admin/users', params)

export const setUserStatus = (id, status) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          if (!['active', 'suspended'].includes(status)) fail(400, 'Unknown status.')
          if (id === admin._id) fail(400, 'You cannot suspend your own account.')
          const u = db.users.find((x) => x._id === id)
          if (!u) fail(404, 'User not found.')
          if (u.role === 'admin') fail(403, 'Administrator accounts cannot be suspended here.')
          u.status = status
          logActivity(db, admin._id, `${status === 'suspended' ? 'Suspended' : 'Reactivated'} ${u.name}`, '/admin/users')
          return publicUser(u)
        }),
      )
    : http.patch(`/admin/users/${id}/status`, { status })

export const setPartnerVerified = (id, verified) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          const u = db.users.find((x) => x._id === id && x.role === 'partner')
          if (!u) fail(404, 'Partner not found.')
          u.partnerProfile = { ...u.partnerProfile, verified: Boolean(verified) }
          notify(db, u._id, 'system', verified ? 'Your partner account is verified' : 'Verification removed', verified ? 'Your packages now show a verified partner badge.' : 'Contact Voyara support for details.', '/partner/settings')
          logActivity(db, admin._id, `${verified ? 'Verified' : 'Unverified'} partner ${u.name}`, '/admin/users')
          return publicUser(u)
        }),
      )
    : http.patch(`/admin/users/${id}/partner-verify`, { verified })

// --- Destinations --------------------------------------------------------

export const CONTINENT_OPTIONS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America']

function validateDestination(db, v, id) {
  const errors = {}
  const len = (s) => (s || '').trim().length
  if (len(v.name) < 2 || len(v.name) > 80) errors.name = 'Name must be 2 to 80 characters.'
  else if (db.destinations.some((d) => d._id !== id && d.slug === slugify(v.name))) errors.name = 'A destination with this name already exists.'
  if (len(v.country) < 2) errors.country = 'Enter the country.'
  if (!CONTINENT_OPTIONS.includes(v.continent)) errors.continent = 'Choose a region.'
  if (!(v.categories || []).length || !v.categories.every((c) => CATEGORIES.some((x) => x.id === c))) errors.categories = 'Choose at least one category.'
  if (len(v.tagline) < 5 || len(v.tagline) > 120) errors.tagline = 'Tagline must be 5 to 120 characters.'
  if (len(v.description) < 50 || len(v.description) > 2000) errors.description = 'Description must be 50 to 2000 characters.'
  if (len(v.bestSeason) < 3) errors.bestSeason = 'Describe the best season.'
  if (!(v.bestMonths || []).length) errors.bestMonths = 'Choose at least one good month.'
  if (!(v.images || []).length) errors.images = 'Choose at least one photo.'
  const lat = Number(v.coordinates?.lat)
  const lng = Number(v.coordinates?.lng)
  if (v.coordinates?.lat === '' || Number.isNaN(lat) || Math.abs(lat) > 90) errors.lat = 'Latitude must be between −90 and 90.'
  if (v.coordinates?.lng === '' || Number.isNaN(lng) || Math.abs(lng) > 180) errors.lng = 'Longitude must be between −180 and 180.'
  if (v.startingPrice !== '' && v.startingPrice != null && !(Number(v.startingPrice) >= 0)) errors.startingPrice = 'Price must be 0 or more.'
  if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
}

const cleanDestination = (v) => ({
  name: v.name.trim(),
  slug: slugify(v.name),
  country: v.country.trim(),
  continent: v.continent,
  categories: v.categories,
  tagline: v.tagline.trim(),
  description: v.description.trim(),
  highlights: (v.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 10),
  bestSeason: v.bestSeason.trim(),
  bestMonths: [...v.bestMonths].map(Number).sort((a, b) => a - b),
  idealDuration: (v.idealDuration || '').trim(),
  startingPrice: v.startingPrice === '' || v.startingPrice == null ? null : Number(v.startingPrice),
  images: v.images,
  coordinates: { lat: Number(v.coordinates.lat), lng: Number(v.coordinates.lng) },
  language: (v.language || '').trim(),
  currency: (v.currency || '').trim(),
  featured: Boolean(v.featured),
  isActive: v.isActive !== false,
})

export const adminListDestinations = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const term = (params.q || '').trim().toLowerCase()
        const items = db.destinations
          .filter((d) => !term || `${d.name} ${d.country}`.toLowerCase().includes(term))
          .filter((d) => params.active === undefined || params.active === '' || String(d.isActive) === params.active)
          .map((d) => enrichDestination(db, d))
          .sort((a, b) => a.name.localeCompare(b.name))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/admin/destinations', params)

export const adminGetDestination = (id) =>
  USE_MOCK
    ? mock(() => {
        requireRole(['admin'])
        const d = getDb().destinations.find((x) => x._id === id)
        if (!d) fail(404, 'Destination not found.')
        return d
      })
    : http.get(`/admin/destinations/${id}`)

export const createDestination = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          validateDestination(db, values)
          const d = { _id: uid('d'), ...cleanDestination(values), createdAt: new Date().toISOString() }
          db.destinations.push(d)
          logActivity(db, admin._id, `Added destination ${d.name}`, '/admin/destinations')
          return d
        }),
      )
    : http.post('/destinations', values)

export const updateDestination = (id, values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          const d = db.destinations.find((x) => x._id === id)
          if (!d) fail(404, 'Destination not found.')
          validateDestination(db, values, id)
          const next = cleanDestination(values)
          if (next.slug !== d.slug) {
            // keep package links pointing at the renamed destination
            db.packages.filter((p) => p.destinationSlug === d.slug).forEach((p) => (p.destinationSlug = next.slug))
            db.trips.filter((t) => t.destination === d.slug).forEach((t) => (t.destination = next.slug))
          }
          Object.assign(d, next)
          logActivity(db, admin._id, `Updated destination ${d.name}`, '/admin/destinations')
          return d
        }),
      )
    : http.patch(`/destinations/${id}`, values)

export const setDestinationActive = (id, isActive) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          const d = db.destinations.find((x) => x._id === id)
          if (!d) fail(404, 'Destination not found.')
          d.isActive = Boolean(isActive)
          logActivity(db, admin._id, `${isActive ? 'Activated' : 'Deactivated'} destination ${d.name}`, '/admin/destinations')
          return d
        }),
      )
    : http.patch(`/destinations/${id}`, { isActive })

export const deleteDestination = (id) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          const d = db.destinations.find((x) => x._id === id)
          if (!d) fail(404, 'Destination not found.')
          const linked = db.packages.filter((p) => p.destinationSlug === d.slug).length + db.trips.filter((t) => t.destination === d.slug).length
          if (linked) fail(409, `${d.name} is used by ${linked} packages or trips. Deactivate it instead.`)
          db.destinations = db.destinations.filter((x) => x._id !== id)
          db.saved = db.saved.filter((s) => !(s.itemType === 'destination' && s.item === id))
          logActivity(db, admin._id, `Deleted destination ${d.name}`, '/admin/destinations')
          return { message: 'Destination deleted.' }
        }),
      )
    : http.del(`/destinations/${id}`)

// --- Packages -------------------------------------------------------------

export const adminListPackages = (params = {}) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const term = (params.q || '').trim().toLowerCase()
        const items = db.packages
          .filter((p) => !params.status || p.status === params.status)
          .map((p) => enrichPackage(db, p))
          .filter((p) => !term || `${p.title} ${p.partner.name} ${p.destination?.name}`.toLowerCase().includes(term))
          .sort((a, b) => (a.status === 'pending_review' ? -1 : 0) - (b.status === 'pending_review' ? -1 : 0) || (b.createdAt || '').localeCompare(a.createdAt || ''))
        return paginate(items, { page: params.page, limit: params.limit || 10 })
      })
    : http.list('/admin/packages', params)

export const adminGetPackage = (id) =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const p = db.packages.find((x) => x._id === id)
        if (!p) fail(404, 'Package not found.')
        return enrichPackage(db, p)
      })
    : http.get(`/admin/packages/${id}`)

export const setPackageStatus = (id, status, moderationNote = '') =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          if (!['published', 'rejected', 'archived'].includes(status)) fail(400, 'Unknown status.')
          const p = db.packages.find((x) => x._id === id)
          if (!p) fail(404, 'Package not found.')
          if (status === 'rejected' && moderationNote.trim().length < 10)
            fail(400, 'Tell the partner what to change, in at least 10 characters.', { moderationNote: 'Enter at least 10 characters.' })
          if (status === 'published' && !p.departures.some((d) => d.isOpen)) fail(409, 'This package has no open departures to publish.')
          p.status = status
          p.moderationNote = moderationNote.trim()
          const msg = { published: `${p.title} is now live on Voyara.`, rejected: `${p.title} needs changes: ${p.moderationNote}`, archived: `${p.title} was archived by Voyara.` }[status]
          notify(db, p.partner, status === 'published' ? 'package_approved' : 'package_rejected', `Package ${status}`, msg, `/partner/packages/${p._id}/edit`)
          logActivity(db, admin._id, `Set “${p.title}” to ${status}`, '/admin/packages')
          return p
        }),
      )
    : http.patch(`/admin/packages/${id}/status`, { status, moderationNote })

export const setPackageFeatured = (id, featured) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          requireRole(['admin'], db)
          const p = db.packages.find((x) => x._id === id)
          if (!p) fail(404, 'Package not found.')
          if (featured && p.status !== 'published') fail(409, 'Only published packages can be featured.')
          p.featured = Boolean(featured)
          return p
        }),
      )
    : http.patch(`/admin/packages/${id}/featured`, { featured })

// --- Stats & reports --------------------------------------------------------

export const getAdminStats = () =>
  USE_MOCK
    ? mock(() => {
        const db = getDb()
        requireRole(['admin'])
        const months = lastMonths(6)
        const paid = db.bookings.filter((b) => ['requested', 'confirmed', 'completed', 'cancellation_requested'].includes(b.status))
        const statuses = ['pending_payment', 'requested', 'confirmed', 'cancellation_requested', 'completed', 'cancelled', 'rejected']
        const byDestination = db.destinations
          .map((d) => ({ name: d.name, count: db.bookings.filter((b) => db.packages.find((p) => p._id === b.package)?.destinationSlug === d.slug).length }))
          .filter((x) => x.count)
          .sort((a, b) => b.count - a.count)
          .slice(0, 6)
        return {
          users: {
            travellers: db.users.filter((u) => u.role === 'traveller').length,
            partners: db.users.filter((u) => u.role === 'partner').length,
            suspended: db.users.filter((u) => u.status === 'suspended').length,
            unverifiedPartners: db.users.filter((u) => u.role === 'partner' && !u.partnerProfile?.verified).length,
          },
          destinations: { active: db.destinations.filter((d) => d.isActive).length, total: db.destinations.length },
          packages: { published: db.packages.filter((p) => p.status === 'published').length, pending: db.packages.filter((p) => p.status === 'pending_review').length },
          reviews: { pending: db.reviews.filter((r) => r.status === 'pending').length },
          bookings: { total: db.bookings.length, byStatus: statuses.map((s) => ({ status: s, count: db.bookings.filter((b) => b.status === s).length })) },
          revenueMock: paid.reduce((s, b) => s + b.totalAmount, 0),
          bookingsByMonth: months.map((m) => ({ month: m, count: db.bookings.filter((b) => b.createdAt.slice(0, 7) === m).length, amount: paid.filter((b) => b.createdAt.slice(0, 7) === m).reduce((s, b) => s + b.totalAmount, 0) })),
          topDestinations: byDestination,
          recentActivity: db.activity.slice(0, 8).map((a) => ({ ...a, userName: db.users.find((u) => u._id === a.user)?.name })),
        }
      })
    : http.get('/admin/stats')

// --- Settings ----------------------------------------------------------------

export const getSettings = () => (USE_MOCK ? mock(() => getDb().settings) : http.get('/admin/settings'))

/** Public subset (maintenance banner, partner sign-ups) — no sign-in needed. */
export const getPublicSettings = () =>
  USE_MOCK ? mock(() => ({ maintenanceMode: getDb().settings.maintenanceMode, allowPartnerSignups: getDb().settings.allowPartnerSignups }), 0) : http.get('/settings/public')

export const updateSettings = (values) =>
  USE_MOCK
    ? mock(() =>
        commit((db) => {
          const admin = requireRole(['admin'], db)
          const errors = {}
          if (!values.platformName || values.platformName.trim().length < 2) errors.platformName = 'Enter the platform name.'
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.supportEmail || '')) errors.supportEmail = 'Enter a valid email address.'
          if (Object.keys(errors).length) fail(400, 'Check the highlighted fields.', errors)
          db.settings = { ...db.settings, platformName: values.platformName.trim(), supportEmail: values.supportEmail.trim(), maintenanceMode: Boolean(values.maintenanceMode), allowPartnerSignups: Boolean(values.allowPartnerSignups) }
          logActivity(db, admin._id, 'Updated platform settings', '/admin/settings')
          return db.settings
        }),
      )
    : http.patch('/admin/settings', values)

/** Preview mode only: restore the original demo data. */
export const resetDemo = () => mock(() => resetDemoData(), 300)

// Administrator: users, partner verification, package moderation and platform settings.
import mongoose from 'mongoose'
import User from '../models/User.js'
import Package from '../models/Package.js'
import Booking from '../models/Booking.js'
import Settings from '../models/Settings.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { notify, logActivity } from '../utils/notify.js'
import { getPaging, sendList, searchRegex } from '../utils/pagination.js'
import { PACKAGE_POPULATE, presentPackage } from '../utils/presenters.js'
import { text, lengthOf, isEmail } from '../utils/validators.js'

// --- Users --------------------------------------------------------------------------

// GET /api/admin/users?role=&status=&unverified=true&q=&page=
export async function listUsers(req, res) {
  const filter = {}
  if (req.query.role) filter.role = req.query.role
  if (req.query.status) filter.status = req.query.status
  if (req.query.unverified === 'true') {
    filter.role = 'partner'
    filter['partnerProfile.verified'] = { $ne: true }
  }
  const term = searchRegex(req.query.q)
  if (term) filter.$or = [{ name: term }, { email: term }, { 'partnerProfile.businessName': term }]

  const { page, limit, skip } = getPaging(req.query, 10)
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ])

  // Bookings (as traveller or partner) and packages per user, counted in two aggregations.
  const ids = users.map((u) => u._id)
  const [asTraveller, asPartner, packages] = await Promise.all([
    Booking.aggregate([{ $match: { traveller: { $in: ids } } }, { $group: { _id: '$traveller', n: { $sum: 1 } } }]),
    Booking.aggregate([{ $match: { partner: { $in: ids } } }, { $group: { _id: '$partner', n: { $sum: 1 } } }]),
    Package.aggregate([{ $match: { partner: { $in: ids } } }, { $group: { _id: '$partner', n: { $sum: 1 } } }]),
  ])
  const count = (rows, id) => rows.find((r) => String(r._id) === String(id))?.n || 0

  const items = users.map((u) => ({
    ...u.toJSON(),
    bookingCount: count(asTraveller, u._id) + count(asPartner, u._id),
    packageCount: count(packages, u._id),
  }))
  sendList(res, items, { page, limit, total })
}

// PATCH /api/admin/users/:id/status  { status: 'active' | 'suspended' }
export async function setUserStatus(req, res) {
  const { status } = req.body
  if (!['active', 'suspended'].includes(status)) throw httpError(400, 'Unknown status.')
  if (String(req.params.id) === String(req.user._id)) throw httpError(400, 'You cannot suspend your own account.')

  const user = await User.findById(req.params.id)
  if (!user) throw httpError(404, 'User not found.')
  if (user.role === 'admin') throw httpError(403, 'Administrator accounts cannot be suspended here.')

  user.status = status
  await user.save()
  await logActivity(req.user._id, `${status === 'suspended' ? 'Suspended' : 'Reactivated'} ${user.name}`, '/admin/users')
  res.json({ data: user })
}

// PATCH /api/admin/users/:id/partner-verify  { verified: true | false }
export async function setPartnerVerified(req, res) {
  const verified = Boolean(req.body.verified)
  const user = await User.findOne({ _id: req.params.id, role: 'partner' })
  if (!user) throw httpError(404, 'Partner not found.')

  user.partnerProfile = { ...user.partnerProfile?.toObject?.(), verified }
  await user.save()

  await notify(
    user._id,
    'system',
    verified ? 'Your partner account is verified' : 'Verification removed',
    verified ? 'Your packages now show a verified partner badge.' : 'Contact Voyara support for details.',
    '/partner/settings',
  )
  await logActivity(req.user._id, `${verified ? 'Verified' : 'Unverified'} partner ${user.name}`, '/admin/users')
  res.json({ data: user })
}

// --- Packages -----------------------------------------------------------------------

// GET /api/admin/packages?status=&q=&page= — every package, pending review first
export async function adminListPackages(req, res) {
  const filter = {}
  if (req.query.status) filter.status = req.query.status

  let packages = await Package.find(filter).sort({ createdAt: -1 }).populate(PACKAGE_POPULATE)
  let items = packages.map(presentPackage)

  const term = searchRegex(req.query.q)
  if (term) items = items.filter((p) => term.test(`${p.title} ${p.partner.name} ${p.destination?.name || ''}`))
  items.sort((a, b) => Number(b.status === 'pending_review') - Number(a.status === 'pending_review'))

  const { page, limit, skip } = getPaging(req.query, 10)
  sendList(res, items.slice(skip, skip + limit), { page, limit, total: items.length })
}

// GET /api/admin/packages/:id
export async function adminGetPackage(req, res) {
  const pkg = await Package.findById(req.params.id).populate(PACKAGE_POPULATE)
  if (!pkg) throw httpError(404, 'Package not found.')
  res.json({ data: presentPackage(pkg) })
}

// PATCH /api/admin/packages/:id/status  { status: 'published' | 'rejected' | 'archived', moderationNote? }
export async function setPackageStatus(req, res) {
  const { status } = req.body
  const note = text(req.body.moderationNote)
  if (!['published', 'rejected', 'archived'].includes(status)) throw httpError(400, 'Unknown status.')

  const pkg = await Package.findById(req.params.id)
  if (!pkg) throw httpError(404, 'Package not found.')
  if (status === 'rejected' && note.length < 10) {
    throw httpError(400, 'Tell the partner what to change, in at least 10 characters.', { moderationNote: 'Enter at least 10 characters.' })
  }
  if (status === 'published' && !pkg.departures.some((d) => d.isOpen)) throw httpError(409, 'This package has no open departures to publish.')

  pkg.status = status
  pkg.moderationNote = note
  if (status !== 'published') pkg.featured = false
  await pkg.save()

  const message = {
    published: `${pkg.title} is now live on Voyara.`,
    rejected: `${pkg.title} needs changes: ${note}`,
    archived: `${pkg.title} was archived by Voyara.`,
  }[status]
  await notify(pkg.partner, status === 'published' ? 'package_approved' : 'package_rejected', `Package ${status}`, message, `/partner/packages/${pkg._id}/edit`)
  await logActivity(req.user._id, `Set “${pkg.title}” to ${status}`, '/admin/packages')

  const fresh = await Package.findById(pkg._id).populate(PACKAGE_POPULATE)
  res.json({ data: presentPackage(fresh) })
}

// PATCH /api/admin/packages/:id/featured  { featured: true | false }
export async function setPackageFeatured(req, res) {
  const pkg = await Package.findById(req.params.id)
  if (!pkg) throw httpError(404, 'Package not found.')
  if (req.body.featured && pkg.status !== 'published') throw httpError(409, 'Only published packages can be featured.')
  pkg.featured = Boolean(req.body.featured)
  await pkg.save()
  const fresh = await Package.findById(pkg._id).populate(PACKAGE_POPULATE)
  res.json({ data: presentPackage(fresh) })
}

// --- Settings -----------------------------------------------------------------------

// GET /api/admin/settings
export async function getSettings(req, res) {
  res.json({ data: await Settings.getSingleton() })
}

// PATCH /api/admin/settings  { platformName, supportEmail, maintenanceMode, allowPartnerSignups }
export async function updateSettings(req, res) {
  const v = req.body
  const errors = {}
  if (lengthOf(v.platformName) < 2) errors.platformName = 'Enter the platform name.'
  if (!isEmail(v.supportEmail)) errors.supportEmail = 'Enter a valid email address.'
  throwIfErrors(errors)

  const settings = await Settings.getSingleton()
  settings.set({
    platformName: text(v.platformName),
    supportEmail: text(v.supportEmail),
    maintenanceMode: Boolean(v.maintenanceMode),
    allowPartnerSignups: Boolean(v.allowPartnerSignups),
  })
  await settings.save()
  await logActivity(req.user._id, 'Updated platform settings', '/admin/settings')
  res.json({ data: settings })
}

// --- System -------------------------------------------------------------------------

// GET /api/admin/system — which database and database user the API is connected as (never the password),
// and that user's roles. Used to confirm the least-privilege database user is in use.
export async function getSystemInfo(req, res) {
  const status = await mongoose.connection.db.command({ connectionStatus: 1 })
  res.json({
    data: {
      database: mongoose.connection.name,
      dbUser: status.authInfo?.authenticatedUsers?.[0]?.user || null,
      dbRoles: (status.authInfo?.authenticatedUserRoles || []).map((r) => `${r.role}@${r.db}`),
      node: process.version,
      uptimeSeconds: Math.round(process.uptime()),
    },
  })
}

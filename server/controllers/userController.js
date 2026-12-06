import User from '../models/User.js'
import Activity from '../models/Activity.js'
import Booking from '../models/Booking.js'
import Package from '../models/Package.js'
import Trip from '../models/Trip.js'
import ItineraryItem from '../models/ItineraryItem.js'
import Expense from '../models/Expense.js'
import SavedItem from '../models/SavedItem.js'
import Notification from '../models/Notification.js'
import httpError, { throwIfErrors } from '../utils/httpError.js'
import { logActivity } from '../utils/notify.js'
import { text, lengthOf, isPhone, isUrl, isIntBetween } from '../utils/validators.js'
import { CATEGORIES, ACTIVE_BOOKING_STATUSES } from '../utils/constants.js'

// GET /api/users/me
export async function getProfile(req, res) {
  res.json({ data: req.user })
}

// PATCH /api/users/me  { name, phone, interests?, partnerProfile? }
// email, role and status can never be changed here.
export async function updateProfile(req, res) {
  const { name, phone, interests, partnerProfile, avatarUrl } = req.body
  const user = req.user

  const errors = {}
  if (lengthOf(name) < 2 || lengthOf(name) > 80) errors.name = 'Enter your name.'
  if (phone && !isPhone(phone)) errors.phone = 'Enter a phone number with 8 to 15 digits.'
  if (user.role === 'partner') {
    if (lengthOf(partnerProfile?.businessName) < 2) errors.businessName = 'Enter your business name.'
    if (partnerProfile?.website && !isUrl(partnerProfile.website)) errors.website = 'Enter a full URL starting with https://'
  }
  throwIfErrors(errors)

  user.name = text(name)
  user.phone = text(phone)
  if (typeof avatarUrl === 'string') user.avatarUrl = text(avatarUrl)
  if (user.role === 'traveller' && Array.isArray(interests)) {
    user.interests = interests.filter((c) => CATEGORIES.includes(c))
  }
  if (user.role === 'partner') {
    user.partnerProfile = {
      businessName: text(partnerProfile.businessName),
      city: text(partnerProfile.city),
      description: text(partnerProfile.description),
      website: text(partnerProfile.website),
      since: Number(partnerProfile.since) || user.partnerProfile?.since,
      verified: Boolean(user.partnerProfile?.verified), // only an admin can change this
    }
  }

  await user.save()
  await logActivity(user._id, 'Updated profile')
  res.json({ data: user })
}

// DELETE /api/users/me  { password }
// Removes the account and the user's own planning data. Blocked while bookings or packages are still active.
export async function deleteAccount(req, res) {
  const user = await User.findById(req.user._id).select('+password')
  if (user.role === 'admin') throw httpError(403, 'Administrator accounts cannot be deleted here.')
  if (!req.body.password || !(await user.matchPassword(req.body.password))) {
    throw httpError(401, 'Your password is incorrect.', { password: 'This is not your password.' })
  }

  const activeBookings = await Booking.countDocuments({
    $or: [{ traveller: user._id }, { partner: user._id }],
    status: { $in: ACTIVE_BOOKING_STATUSES },
  })
  if (activeBookings) throw httpError(409, 'Resolve your active bookings before deleting your account.')
  if (user.role === 'partner' && (await Package.exists({ partner: user._id, status: { $ne: 'archived' } }))) {
    throw httpError(409, 'Archive your packages before deleting your account.')
  }

  const trips = await Trip.find({ traveller: user._id }).select('_id')
  const tripIds = trips.map((t) => t._id)
  await Promise.all([
    ItineraryItem.deleteMany({ trip: { $in: tripIds } }),
    Expense.deleteMany({ trip: { $in: tripIds } }),
    Trip.deleteMany({ traveller: user._id }),
    SavedItem.deleteMany({ user: user._id }),
    Notification.deleteMany({ recipient: user._id }),
    Activity.deleteMany({ user: user._id }),
  ])
  await user.deleteOne()

  res.json({ message: 'Account deleted.' })
}

// GET /api/users/me/activity?limit=8
export async function getMyActivity(req, res) {
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 8))
  const items = await Activity.find({ user: req.user._id }).sort({ at: -1 }).limit(limit)
  res.json({ data: items })
}

// --- Saved travellers (traveller only) -----------------------------------

function validateTraveller(body, user, editingId) {
  const errors = {}
  if (lengthOf(body.fullName) < 2 || lengthOf(body.fullName) > 80) errors.fullName = 'Enter the full name.'
  if (!isIntBetween(body.age, 0, 120)) errors.age = 'Enter an age from 0 to 120.'
  throwIfErrors(errors)

  const name = text(body.fullName).toLowerCase()
  const duplicate = user.savedTravellers.find((t) => t.fullName.toLowerCase() === name && String(t._id) !== String(editingId))
  if (duplicate) {
    throw httpError(409, `${duplicate.fullName} is already saved.`, { fullName: 'A traveller with this name is already saved.' })
  }
}

// GET /api/users/me/travellers
export async function listSavedTravellers(req, res) {
  res.json({ data: req.user.savedTravellers })
}

// POST /api/users/me/travellers  { fullName, age }
export async function addSavedTraveller(req, res) {
  const user = req.user
  validateTraveller(req.body, user)
  user.savedTravellers.push({ fullName: text(req.body.fullName), age: Number(req.body.age) })
  await user.save()
  res.status(201).json({ data: user.savedTravellers.at(-1) })
}

// PATCH /api/users/me/travellers/:id
export async function updateSavedTraveller(req, res) {
  const user = req.user
  const traveller = user.savedTravellers.id(req.params.id)
  if (!traveller) throw httpError(404, 'Traveller not found.')
  validateTraveller(req.body, user, traveller._id)
  traveller.fullName = text(req.body.fullName)
  traveller.age = Number(req.body.age)
  await user.save()
  res.json({ data: traveller })
}

// DELETE /api/users/me/travellers/:id
export async function deleteSavedTraveller(req, res) {
  const user = req.user
  const traveller = user.savedTravellers.id(req.params.id)
  if (!traveller) throw httpError(404, 'Traveller not found.')
  traveller.deleteOne()
  await user.save()
  res.json({ message: 'Traveller removed.' })
}

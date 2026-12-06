// Demo data loader.
//   npm run seed          → loads the demo data only if the database is empty (safe to run every time)
//   npm run seed:reset    → DELETES all VOYARA data, then loads the demo data again
//
// demoData.json holds the same fictional people, partners, packages, bookings, trips and reviews
// the frontend preview used. Its ids are short labels ("u-traveller", "k01"); this script turns
// each label into a real MongoDB ObjectId and every demo account gets the bcrypt-hashed password below.
import 'dotenv/config'
import { readFile } from 'fs/promises'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

import User from '../models/User.js'
import Destination from '../models/Destination.js'
import Package from '../models/Package.js'
import Booking from '../models/Booking.js'
import Review from '../models/Review.js'
import Trip from '../models/Trip.js'
import ItineraryItem from '../models/ItineraryItem.js'
import Expense from '../models/Expense.js'
import SavedItem from '../models/SavedItem.js'
import Notification from '../models/Notification.js'
import Activity from '../models/Activity.js'
import Message from '../models/Message.js'
import Settings from '../models/Settings.js'
import Subscriber from '../models/Subscriber.js'
import { updatePackageRating } from '../utils/ratings.js'
import { connectToMongo } from '../config/db.js'

const DEMO_PASSWORD = 'Voyara@123'
const ALL_MODELS = [User, Destination, Package, Booking, Review, Trip, ItineraryItem, Expense, SavedItem, Notification, Activity, Message, Settings, Subscriber]

// One ObjectId per label, created the first time the label is seen.
const ids = new Map()
const id = (label) => {
  if (label === null || label === undefined) return label
  if (!ids.has(label)) ids.set(label, new mongoose.Types.ObjectId())
  return ids.get(label)
}
const date = (value) => (value ? new Date(value) : value)

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is missing in server/.env')
    process.exit(1)
  }
  const reset = process.argv.includes('--reset')
  await connectToMongo(process.env.MONGODB_URI)
  console.log(`Connected to ${mongoose.connection.name}`)

  if (!reset && (await User.estimatedDocumentCount()) > 0) {
    console.log('The database already has data, so nothing was changed.')
    console.log('To wipe it and load the demo data again, run: npm run seed:reset')
    return
  }
  if (reset) {
    await Promise.all(ALL_MODELS.map((Model) => Model.deleteMany({})))
    console.log('Removed existing VOYARA data.')
  }

  const data = JSON.parse(await readFile(new URL('./demoData.json', import.meta.url), 'utf8'))
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12) // insertMany skips the save hook, so hash once here

  await User.insertMany(
    data.users.map((u) => ({
      ...u,
      _id: id(u._id),
      password: passwordHash,
      savedTravellers: (u.savedTravellers || []).map((t) => ({ ...t, _id: id(t._id) })),
      createdAt: date(u.createdAt),
    })),
  )

  await Destination.insertMany(data.destinations.map((d) => ({ ...d, _id: id(d._id), createdAt: date(d.createdAt) })))
  const destinationIdBySlug = new Map(data.destinations.map((d) => [d.slug, id(d._id)]))

  await Package.insertMany(
    data.packages.map(({ destinationSlug, partnerId: _partnerId, rating: _rating, reviewCount: _reviewCount, ...p }) => ({
      ...p,
      _id: id(p._id),
      partner: id(p.partner),
      destination: destinationIdBySlug.get(destinationSlug),
      departures: p.departures.map(({ id: depLabel, ...dep }) => ({ ...dep, _id: id(depLabel) })),
      createdAt: date(p.createdAt),
    })),
  )

  await Booking.insertMany(
    data.bookings.map((b) => ({
      ...b,
      _id: id(b._id),
      traveller: id(b.traveller),
      package: id(b.package),
      partner: id(b.partner),
      departureId: id(b.departureId),
      payment: { ...b.payment, paidAt: date(b.payment.paidAt) },
      cancellation: b.cancellation ? { ...b.cancellation, requestedAt: date(b.cancellation.requestedAt) } : undefined,
      statusHistory: b.statusHistory.map((h) => ({ ...h, at: date(h.at), by: id(h.by) })),
      createdAt: date(b.createdAt),
    })),
  )

  await Review.insertMany(
    data.reviews.map((r) => ({
      ...r,
      _id: id(r._id),
      booking: id(r.booking),
      traveller: id(r.traveller),
      package: id(r.package),
      createdAt: date(r.createdAt),
    })),
  )
  for (const p of data.packages) await updatePackageRating(id(p._id))

  await Trip.insertMany(
    data.trips.map((t) => ({
      ...t,
      _id: id(t._id),
      traveller: id(t.traveller),
      destination: destinationIdBySlug.get(t.destination),
      booking: id(t.booking),
      createdAt: date(t.createdAt),
    })),
  )
  await ItineraryItem.insertMany(data.itineraryItems.map((i) => ({ ...i, _id: id(i._id), trip: id(i.trip) })))
  await Expense.insertMany(
    data.expenses.map((e) => ({ ...e, _id: id(e._id), trip: id(e.trip), traveller: id(e.traveller), createdAt: date(e.createdAt) })),
  )

  await SavedItem.insertMany(data.saved.map((s) => ({ ...s, _id: id(s._id), user: id(s.user), item: id(s.item) })))
  await Notification.insertMany(
    data.notifications.map((n) => ({ ...n, _id: id(n._id), recipient: id(n.recipient), createdAt: date(n.createdAt) })),
  )
  await Settings.create(data.settings)

  console.log('Demo data loaded:')
  console.log(`  ${data.users.length} users, ${data.destinations.length} destinations, ${data.packages.length} packages, ${data.bookings.length} bookings, ${data.reviews.length} reviews, ${data.trips.length} trips`)
  console.log(`Demo accounts (password ${DEMO_PASSWORD}):`)
  console.log('  traveller@voyara.demo   partner@voyara.demo   admin@voyara.demo')
}

main()
  .catch((err) => {
    console.error('Seeding failed:', err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())

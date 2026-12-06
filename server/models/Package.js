import mongoose from 'mongoose'
import { CATEGORIES, PACKAGE_STATUSES } from '../utils/constants.js'

const DATE_ONLY = [/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.']

// One date a package runs on. Embedded because a departure belongs to exactly one package.
// Its _id is what bookings store as `departureId`.
const departureSchema = new mongoose.Schema({
  startDate: { type: String, required: true, match: DATE_ONLY },
  seatsTotal: { type: Number, required: true, min: 1 },
  // Only the server changes seatsBooked, with one atomic update (see paymentController).
  seatsBooked: { type: Number, default: 0, min: 0 },
  isOpen: { type: Boolean, default: true },
})

const itineraryDaySchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false },
)

// Refund rules, e.g. [{ daysBefore: 30, refundPercent: 100 }, { daysBefore: 14, refundPercent: 50 }]
const cancellationTierSchema = new mongoose.Schema(
  {
    daysBefore: { type: Number, required: true, min: 0 },
    refundPercent: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false },
)

const packageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // set from the logged-in partner
    category: { type: String, required: true, enum: CATEGORIES },
    summary: { type: String, required: true, trim: true, minlength: 20, maxlength: 300 },
    durationDays: { type: Number, required: true, min: 1, max: 30 },
    pricePerPerson: { type: Number, required: true, min: 1000 }, // whole rupees
    maxGroupSize: { type: Number, required: true, min: 1, max: 50 },
    inclusions: [{ type: String, trim: true }],
    exclusions: [{ type: String, trim: true }],
    itinerary: [itineraryDaySchema],
    departures: [departureSchema],
    cancellationPolicy: { type: String, default: '' },
    cancellationTiers: [cancellationTierSchema],
    images: [{ type: String }],
    status: { type: String, enum: PACKAGE_STATUSES, default: 'draft' },
    moderationNote: { type: String, trim: true, default: '' },
    featured: { type: Boolean, default: false },
    // Kept up to date from approved reviews (see utils/ratings.js).
    rating: { type: Number, default: null },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

packageSchema.index({ partner: 1, status: 1 })
packageSchema.index({ destination: 1, status: 1 })
packageSchema.index({ status: 1, featured: 1 })

export default mongoose.model('Package', packageSchema)

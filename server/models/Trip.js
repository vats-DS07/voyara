import mongoose from 'mongoose'
import { TRIP_STATUSES } from '../utils/constants.js'

const DATE_ONLY = [/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.']

// A traveller's own trip plan (independent of bookings unless `booking` is set).
const tripSchema = new mongoose.Schema(
  {
    traveller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true },
    startDate: { type: String, required: true, match: DATE_ONLY },
    endDate: { type: String, required: true, match: DATE_ONLY },
    travellers: { type: Number, required: true, min: 1, max: 20 },
    budget: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: TRIP_STATUSES, default: 'planning' },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

tripSchema.index({ traveller: 1, startDate: 1 })

export default mongoose.model('Trip', tripSchema)

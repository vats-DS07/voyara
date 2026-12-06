import mongoose from 'mongoose'
import { ITEM_TYPES } from '../utils/constants.js'

// One activity on one day of a trip. A separate collection (not embedded in Trip)
// because the planner adds, edits, deletes and reorders items one at a time.
const itineraryItemSchema = new mongoose.Schema(
  {
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
    day: { type: Number, required: true, min: 1 },
    order: { type: Number, default: 0 }, // position within the day, starting at 0
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    type: { type: String, enum: ITEM_TYPES, default: 'activity' },
    location: {
      type: new mongoose.Schema(
        { name: { type: String, trim: true, default: '' }, lat: { type: Number, default: null }, lng: { type: Number, default: null } },
        { _id: false },
      ),
      default: null,
    },
    startTime: { type: String, default: '' }, // HH:mm
    durationMinutes: { type: Number, min: 0, max: 1440, default: null },
    estimatedCost: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

itineraryItemSchema.index({ trip: 1, day: 1, order: 1 })

export default mongoose.model('ItineraryItem', itineraryItemSchema)

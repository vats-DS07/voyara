import mongoose from 'mongoose'
import { BOOKING_STATUSES } from '../utils/constants.js'

// A traveller's request to join one departure of one package.
// Price and total are copied from the package ON THE SERVER at booking time.
const bookingSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true }, // e.g. VYR-27K4-9QXT
    traveller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    package: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    partner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    departureId: { type: mongoose.Schema.Types.ObjectId, required: true },
    departureDate: { type: String, required: true }, // YYYY-MM-DD snapshot
    travellersCount: { type: Number, required: true, min: 1 },
    travellerDetails: [
      new mongoose.Schema(
        { fullName: { type: String, required: true, trim: true }, age: { type: Number, required: true, min: 0, max: 120 } },
        { _id: false },
      ),
    ],
    contact: {
      email: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
    },
    pricePerPerson: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending_payment' },
    // DEMO payment only — no card or bank data is ever stored.
    payment: {
      status: { type: String, enum: ['unpaid', 'paid', 'refunded', 'partially_refunded'], default: 'unpaid' },
      method: { type: String, default: 'MOCK' },
      transactionId: { type: String },
      paidAt: { type: Date },
      refundAmount: { type: Number },
    },
    cancellation: {
      requestedAt: { type: Date },
      reason: { type: String, trim: true },
      refundPercent: { type: Number },
      decidedAt: { type: Date },
      approved: { type: Boolean },
    },
    partnerNote: { type: String, trim: true, default: '' },
    adminNote: { type: String, trim: true, default: '' },
    statusHistory: [
      new mongoose.Schema(
        { status: String, at: { type: Date, default: Date.now }, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } },
        { _id: false },
      ),
    ],
    idempotencyKey: { type: String }, // one per checkout attempt, stops double submits
    // Set while a demo payment is being processed, so two simultaneous payment requests for the SAME
    // booking cannot both reserve seats (see paymentController.payMock). Cleared when it finishes.
    paymentLockedAt: { type: Date },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

bookingSchema.index({ traveller: 1, createdAt: -1 })
bookingSchema.index({ partner: 1, status: 1 })
bookingSchema.index({ package: 1, departureId: 1 })
bookingSchema.index(
  { traveller: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
)

/** Change the status and record who did it and when. */
bookingSchema.methods.setStatus = function (status, userId) {
  this.status = status
  this.statusHistory.push({ status, at: new Date(), by: userId })
}

export default mongoose.model('Booking', bookingSchema)

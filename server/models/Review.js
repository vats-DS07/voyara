import mongoose from 'mongoose'

const reviewSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true }, // one review per booking
    traveller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    package: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 80, default: '' },
    comment: { type: String, required: true, trim: true, minlength: 20, maxlength: 1000 },
    status: { type: String, enum: ['pending', 'approved', 'hidden'], default: 'pending' },
    partnerReply: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

reviewSchema.index({ package: 1, status: 1, createdAt: -1 })

export default mongoose.model('Review', reviewSchema)

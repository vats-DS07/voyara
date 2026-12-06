import mongoose from 'mongoose'

// A destination or package a user has saved. The unique index makes saving twice impossible.
const savedItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    itemType: { type: String, enum: ['destination', 'package'], required: true },
    item: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

savedItemSchema.index({ user: 1, itemType: 1, item: 1 }, { unique: true })

export default mongoose.model('SavedItem', savedItemSchema)

import mongoose from 'mongoose'

// Messages sent from the public Contact page.
const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true },
    topic: { type: String, trim: true, default: 'general' },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

export default mongoose.model('Message', messageSchema)

import mongoose from 'mongoose'

// Newsletter sign-ups from the home page.
const subscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address.'],
    },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

export default mongoose.model('Subscriber', subscriberSchema)

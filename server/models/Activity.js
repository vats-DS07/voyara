import mongoose from 'mongoose'

// "Recent activity" lines shown on dashboards, e.g. "Created trip “Kyoto in maple season”".
const activitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    link: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { toJSON: { versionKey: false } },
)

activitySchema.index({ user: 1, at: -1 })

export default mongoose.model('Activity', activitySchema)

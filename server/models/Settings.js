import mongoose from 'mongoose'

// Platform-wide settings. There is only ever one document in this collection.
const settingsSchema = new mongoose.Schema(
  {
    platformName: { type: String, default: 'Voyara', trim: true },
    supportEmail: { type: String, default: 'hello@voyara.demo', trim: true },
    maintenanceMode: { type: Boolean, default: false }, // pauses new bookings
    allowPartnerSignups: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

/** Return the settings document, creating it with defaults the first time. */
settingsSchema.statics.getSingleton = async function () {
  return (await this.findOne()) || this.create({})
}

export default mongoose.model('Settings', settingsSchema)

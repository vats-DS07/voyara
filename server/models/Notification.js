import mongoose from 'mongoose'
import { NOTIFICATION_TYPES } from '../utils/constants.js'

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: 'system' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '' }, // app path, e.g. /traveller/bookings/<id>
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { versionKey: false } },
)

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 })

export default mongoose.model('Notification', notificationSchema)

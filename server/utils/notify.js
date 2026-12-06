import Notification from '../models/Notification.js'
import Activity from '../models/Activity.js'
import User from '../models/User.js'

/** Send an in-app notification to one user. */
export function notify(recipient, type, title, message, link = '') {
  if (!recipient) return null
  return Notification.create({ recipient, type, title, message, link })
}

/** Send the same notification to every admin. */
export async function notifyAdmins(type, title, message, link = '') {
  const admins = await User.find({ role: 'admin' }).select('_id')
  await Promise.all(admins.map((a) => notify(a._id, type, title, message, link)))
}

/** Add a line to the user's recent-activity history. */
export function logActivity(userId, text, link = '') {
  return Activity.create({ user: userId, text, link })
}

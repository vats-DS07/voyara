// In-app notifications. Every query is limited to the signed-in user's own notifications.
import Notification from '../models/Notification.js'
import httpError from '../utils/httpError.js'
import { getPaging, sendList } from '../utils/pagination.js'

// GET /api/notifications?unread=true&page=&limit= — also returns unreadCount for the bell
export async function listNotifications(req, res) {
  const filter = { recipient: req.user._id }
  if (req.query.unread === 'true') filter.isRead = false

  const { page, limit, skip } = getPaging(req.query, 10)
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ])
  sendList(res, items, { page, limit, total }, { unreadCount })
}

// PATCH /api/notifications/:id/read  { isRead: true | false }
export async function markRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { isRead: req.body.isRead !== false },
    { returnDocument: 'after' },
  )
  if (!notification) throw httpError(404, 'Notification not found.')
  res.json({ data: notification })
}

// PATCH /api/notifications/read-all
export async function markAllRead(req, res) {
  await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true })
  res.json({ message: 'All caught up.' })
}

// DELETE /api/notifications/:id
export async function deleteNotification(req, res) {
  const deleted = await Notification.findOneAndDelete({ _id: req.params.id, recipient: req.user._id })
  if (!deleted) throw httpError(404, 'Notification not found.')
  res.json({ message: 'Notification removed.' })
}

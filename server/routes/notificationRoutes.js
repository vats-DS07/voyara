import { Router } from 'express'
import { listNotifications, markRead, markAllRead, deleteNotification } from '../controllers/notificationController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect)

router.get('/', listNotifications)
router.patch('/read-all', markAllRead) // before "/:id" routes
router.patch('/:id/read', markRead)
router.delete('/:id', deleteNotification)

export default router

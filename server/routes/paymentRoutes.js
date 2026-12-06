import { Router } from 'express'
import { payMock, paymentHistory } from '../controllers/paymentController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

// DEMO payments only — see paymentController.js.
const router = Router()

router.use(protect, authorize('traveller'))

router.post('/mock', payMock)
router.get('/history', paymentHistory)

export default router

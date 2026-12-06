import { Router } from 'express'
import { createBooking, listMyBookings, getBooking, cancelUnpaidBooking, requestCancellation } from '../controllers/bookingController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect)

router.post('/', authorize('traveller'), createBooking)
router.get('/mine', authorize('traveller'), listMyBookings)
router.get('/:id', getBooking) // any role; the controller limits what each role can open
router.post('/:id/cancel', authorize('traveller'), cancelUnpaidBooking)
router.post('/:id/cancel-request', authorize('traveller'), requestCancellation)

export default router

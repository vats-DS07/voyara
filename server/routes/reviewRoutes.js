import { Router } from 'express'
import { listReviewableBookings, listMyReviews, createReview, updateMyReview } from '../controllers/reviewController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

// Traveller review routes. Partner replies and admin moderation are in partnerRoutes / adminRoutes.
const router = Router()

router.use(protect, authorize('traveller'))

router.get('/eligible', listReviewableBookings)
router.get('/mine', listMyReviews)
router.post('/', createReview)
router.patch('/:id', updateMyReview)

export default router

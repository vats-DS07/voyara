import { Router } from 'express'
import {
  listMyPackages,
  getMyPackage,
  createPackage,
  updatePackage,
  submitPackage,
  archivePackage,
  addDeparture,
  updateDeparture,
  deleteDeparture,
} from '../controllers/partnerPackageController.js'
import { listPartnerBookings, getPartnerBooking, confirmBooking, rejectBooking, decideCancellation } from '../controllers/bookingController.js'
import { listPartnerReviews, replyToReview } from '../controllers/reviewController.js'
import { getPartnerStats } from '../controllers/statsController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect, authorize('partner')) // every /api/partner route is for travel partners only

// Packages and departures (own packages only — checked in the controller)
router.route('/packages').get(listMyPackages).post(createPackage)
router.route('/packages/:id').get(getMyPackage).patch(updatePackage)
router.post('/packages/:id/submit', submitPackage)
router.patch('/packages/:id/archive', archivePackage)
router.post('/packages/:id/departures', addDeparture)
router.route('/packages/:id/departures/:depId').patch(updateDeparture).delete(deleteDeparture)

// Booking requests on own packages
router.get('/bookings', listPartnerBookings)
router.get('/bookings/:id', getPartnerBooking)
router.patch('/bookings/:id/confirm', confirmBooking)
router.patch('/bookings/:id/reject', rejectBooking)
router.patch('/bookings/:id/cancellation', decideCancellation)

// Reviews and analytics
router.get('/reviews', listPartnerReviews)
router.patch('/reviews/:id/reply', replyToReview)
router.get('/stats', getPartnerStats)

export default router

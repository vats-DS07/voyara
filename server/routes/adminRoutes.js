import { Router } from 'express'
import {
  listUsers,
  setUserStatus,
  setPartnerVerified,
  adminListPackages,
  adminGetPackage,
  setPackageStatus,
  setPackageFeatured,
  getSettings,
  updateSettings,
  getSystemInfo,
} from '../controllers/adminController.js'
import { adminListDestinations, adminGetDestination } from '../controllers/destinationController.js'
import { listAllBookings, adminSetBookingStatus, completePastBookings } from '../controllers/bookingController.js'
import { listAllReviews, moderateReview } from '../controllers/reviewController.js'
import { getAdminStats } from '../controllers/statsController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect, authorize('admin')) // every /api/admin route is for administrators only

router.get('/stats', getAdminStats)
router.get('/system', getSystemInfo)

router.get('/users', listUsers)
router.patch('/users/:id/status', setUserStatus)
router.patch('/users/:id/partner-verify', setPartnerVerified)

// Destination create/update/delete are on /api/destinations (admin-only there too).
router.get('/destinations', adminListDestinations)
router.get('/destinations/:id', adminGetDestination)

router.get('/packages', adminListPackages)
router.get('/packages/:id', adminGetPackage)
router.patch('/packages/:id/status', setPackageStatus)
router.patch('/packages/:id/featured', setPackageFeatured)

router.get('/bookings', listAllBookings)
router.post('/bookings/complete-past', completePastBookings)
router.patch('/bookings/:id/status', adminSetBookingStatus)

router.get('/reviews', listAllReviews)
router.patch('/reviews/:id/status', moderateReview)

router.route('/settings').get(getSettings).patch(updateSettings)

export default router

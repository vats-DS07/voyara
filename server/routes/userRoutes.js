import { Router } from 'express'
import {
  getProfile,
  updateProfile,
  deleteAccount,
  getMyActivity,
  listSavedTravellers,
  addSavedTraveller,
  updateSavedTraveller,
  deleteSavedTraveller,
} from '../controllers/userController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect) // every /api/users route needs a signed-in user

router.route('/me').get(getProfile).patch(updateProfile).delete(deleteAccount)
router.get('/me/activity', getMyActivity)

router.route('/me/travellers').get(authorize('traveller'), listSavedTravellers).post(authorize('traveller'), addSavedTraveller)
router
  .route('/me/travellers/:id')
  .patch(authorize('traveller'), updateSavedTraveller)
  .delete(authorize('traveller'), deleteSavedTraveller)

export default router

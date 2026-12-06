import { Router } from 'express'
import {
  listDestinations,
  suggestDestinations,
  recommendDestinations,
  getDestination,
  createDestination,
  updateDestination,
  deleteDestination,
} from '../controllers/destinationController.js'
import { protect, authorize } from '../middleware/authMiddleware.js'

const router = Router()

// Public. Fixed paths come before "/:slug", otherwise "suggest" would be read as a slug.
router.get('/', listDestinations)
router.get('/suggest', suggestDestinations)
router.get('/recommended', protect, authorize('traveller'), recommendDestinations)
router.get('/:slug', getDestination)

// Admin only.
router.post('/', protect, authorize('admin'), createDestination)
router.patch('/:id', protect, authorize('admin'), updateDestination)
router.delete('/:id', protect, authorize('admin'), deleteDestination)

export default router

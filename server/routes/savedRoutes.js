import { Router } from 'express'
import { listSaved, toggleSaved, saveItem, removeSaved } from '../controllers/savedController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = Router()

router.use(protect) // any signed-in user can save items

router.get('/', listSaved)
router.post('/toggle', toggleSaved)
router.post('/', saveItem)
router.delete('/:itemType/:itemId', removeSaved)

export default router

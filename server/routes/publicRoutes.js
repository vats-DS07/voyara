import { Router } from 'express'
import { submitContactMessage, getPublicSettings, subscribeNewsletter } from '../controllers/publicController.js'

const router = Router()

router.post('/contact', submitContactMessage)
router.get('/settings/public', getPublicSettings)
router.post('/newsletter', subscribeNewsletter)

export default router

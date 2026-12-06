import { Router } from 'express'
import { listPackages, getPackage, listPackageReviews } from '../controllers/packageController.js'

// Public package catalogue. Partner and admin package routes live in partnerRoutes / adminRoutes.
const router = Router()

router.get('/', listPackages)
router.get('/:id/reviews', listPackageReviews)
router.get('/:slug', getPackage)

export default router

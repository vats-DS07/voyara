import { Router } from 'express'
import { register, login, getMe, forgotPassword, resetPassword, changePassword } from '../controllers/authController.js'
import { protect } from '../middleware/authMiddleware.js'
import { authLimiter, registerLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.post('/register', registerLimiter, register)
router.post('/login', authLimiter, login)
router.get('/me', protect, getMe)
router.post('/forgot-password', authLimiter, forgotPassword)
router.post('/reset-password/:token', resetPassword)
router.patch('/change-password', protect, changePassword)

export default router

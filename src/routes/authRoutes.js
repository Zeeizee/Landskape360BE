import { Router } from 'express';
import { body } from 'express-validator';
import { login, logout, me, refresh } from '../controllers/authController.js';
import { validateRequest } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  login
);

router.post(
  '/refresh',
  [body('refreshToken').isString().notEmpty().withMessage('Refresh token is required')],
  validateRequest,
  refresh
);

router.post(
  '/logout',
  [body('refreshToken').optional().isString()],
  validateRequest,
  logout
);

router.get('/me', protect, me);

export default router;

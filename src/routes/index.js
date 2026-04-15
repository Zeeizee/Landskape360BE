import { Router } from 'express';
import authRoutes from './authRoutes.js';
import societyRoutes from './societyRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/societies', societyRoutes);

export default router;

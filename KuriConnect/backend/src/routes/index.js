import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import healthRoutes from './healthRoutes.js';
import hostRoutes from './hostRoutes.js';
import luckyDrawRoutes from './luckyDrawRoutes.js';
import paymentRoutes from './paymentRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/host', hostRoutes);
router.use('/lucky-draw', luckyDrawRoutes);
router.use('/payments', paymentRoutes);

export default router;

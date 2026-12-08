import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import * as luckyDrawController from '../controllers/luckyDrawController.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/verify/:drawSessionId',
  authenticateJWT,
  requireRole(ROLES.SUPER_ADMIN, ROLES.CHITTY_HOST),
  validateRequest({
    params: z.object({ drawSessionId: z.string().trim().min(5).max(80) }),
  }),
  asyncHandler(luckyDrawController.verifyDraw)
);

export default router;

import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import * as luckyDrawController from '../controllers/luckyDrawController.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const sessionParam = z.object({ drawSessionId: z.string().trim().min(5).max(80) });

router.use(authenticateJWT, requireRole(ROLES.SUPER_ADMIN, ROLES.CHITTY_HOST));

router.get(
  '/verify/:drawSessionId',
  validateRequest({ params: sessionParam }),
  asyncHandler(luckyDrawController.verifyDraw)
);

router.get(
  '/reports/:drawSessionId/pdf',
  validateRequest({ params: sessionParam }),
  asyncHandler(luckyDrawController.downloadDrawPdf)
);

router.get(
  '/reports/:drawSessionId/csv',
  validateRequest({ params: sessionParam }),
  asyncHandler(luckyDrawController.downloadDrawCsv)
);

export default router;

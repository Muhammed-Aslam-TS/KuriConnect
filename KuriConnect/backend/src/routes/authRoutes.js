import { Router } from 'express';
import { z } from 'zod';
import {
  KYC_STATUS,
  ROLES,
  THEME_PREFERENCES,
  USER_STATUS,
} from '../config/constants.js';
import * as authController from '../controllers/authController.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const registerHostSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(7).max(20),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  businessName: z.string().trim().min(2).max(160),
  licenseNumber: z.string().trim().max(80).optional(),
  jurisdiction: z.string().trim().min(2).max(20),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(32),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(32).optional(),
  logoutAll: z.boolean().optional().default(false),
});

const preferencesSchema = z.object({
  themePreference: z.enum(Object.values(THEME_PREFERENCES)),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const listHostsQuerySchema = z.object({
  status: z.enum(Object.values(USER_STATUS)).optional(),
  kycStatus: z.enum(Object.values(KYC_STATUS)).optional(),
});

const updateHostStatusSchema = z
  .object({
    status: z.enum(Object.values(USER_STATUS)).optional(),
    kycStatus: z.enum(Object.values(KYC_STATUS)).optional(),
    kycNotes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.status || data.kycStatus || data.kycNotes !== undefined, {
    message: 'At least one of status, kycStatus, or kycNotes must be provided',
  });

// Public Auth Routes (Chitty Host registration + Super Admin/Host login)
router.post(
  '/register-host',
  authRateLimiter,
  validateRequest({ body: registerHostSchema }),
  asyncHandler(authController.registerHost)
);

router.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  asyncHandler(authController.login)
);

router.post(
  '/refresh',
  authRateLimiter,
  validateRequest({ body: refreshSchema }),
  asyncHandler(authController.refresh)
);

// Authenticated User Routes
router.post(
  '/logout',
  authenticateJWT,
  validateRequest({ body: logoutSchema }),
  asyncHandler(authController.logout)
);

router.get('/me', authenticateJWT, asyncHandler(authController.getMe));

router.patch(
  '/me/preferences',
  authenticateJWT,
  validateRequest({ body: preferencesSchema }),
  asyncHandler(authController.updatePreferences)
);

router.post(
  '/change-password',
  authenticateJWT,
  validateRequest({ body: changePasswordSchema }),
  asyncHandler(authController.changePassword)
);

// Super Admin Governance Routes for Host Onboarding & Verification
router.get(
  '/admin/hosts',
  authenticateJWT,
  requireRole(ROLES.SUPER_ADMIN),
  validateRequest({ query: listHostsQuerySchema }),
  asyncHandler(authController.listHosts)
);

router.patch(
  '/admin/hosts/:hostId/status',
  authenticateJWT,
  requireRole(ROLES.SUPER_ADMIN),
  validateRequest({
    params: z.object({ hostId: objectIdSchema }),
    body: updateHostStatusSchema,
  }),
  asyncHandler(authController.updateHostStatus)
);

export default router;

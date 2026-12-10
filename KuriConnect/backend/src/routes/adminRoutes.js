import { Router } from 'express';
import { z } from 'zod';
import {
  BILLING_CYCLES,
  CANCELLATION_STATUS,
  COMPLIANCE_STATUS,
  DRAW_STATUS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
} from '../config/constants.js';
import * as adminController from '../controllers/adminController.js';
import * as luckyDrawController from '../controllers/luckyDrawController.js';
import * as paymentController from '../controllers/paymentController.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// All /api/v1/admin/* endpoints are restricted to SUPER_ADMIN
router.use(authenticateJWT, requireRole(ROLES.SUPER_ADMIN));

// Read-Only Monitoring & Audit Endpoints (No approval/mutation actions)
router.get('/overview', asyncHandler(adminController.getOverview));

router.get(
  '/schemes',
  validateRequest({
    query: z.object({
      status: z.enum(Object.values(SCHEME_STATUS)).optional(),
      complianceStatus: z.enum(Object.values(COMPLIANCE_STATUS)).optional(),
      mode: z.enum(Object.values(SCHEME_MODES)).optional(),
      jurisdiction: z.string().trim().optional(),
    }),
  }),
  asyncHandler(adminController.listSchemes)
);

router.get(
  '/compliance-checks',
  validateRequest({
    query: z.object({ schemeId: objectIdSchema.optional() }),
  }),
  asyncHandler(adminController.listComplianceChecks)
);

router.get('/jurisdictions', asyncHandler(adminController.listJurisdictions));
router.get('/templates', asyncHandler(adminController.listTemplates));

router.get(
  '/draws',
  validateRequest({
    query: z.object({
      status: z.enum(Object.values(DRAW_STATUS)).optional(),
      schemeId: objectIdSchema.optional(),
    }),
  }),
  asyncHandler(adminController.listDrawSessions)
);

router.get(
  '/draws/export/csv',
  validateRequest({
    query: z.object({
      schemeId: objectIdSchema.optional(),
    }),
  }),
  asyncHandler(luckyDrawController.downloadAdminAllDrawsCsv)
);

router.get(
  '/cancellations',
  validateRequest({
    query: z.object({
      status: z.enum(Object.values(CANCELLATION_STATUS)).optional(),
    }),
  }),
  asyncHandler(adminController.listCancellations)
);

router.get(
  '/audit-logs',
  validateRequest({
    query: z.object({
      type: z.enum(['ALL', 'DRAW', 'AUTH']).optional(),
      limit: z.coerce.number().int().min(1).max(200).optional(),
    }),
  }),
  asyncHandler(adminController.listAuditLogs)
);

router.get('/payments', asyncHandler(paymentController.listAdminPayments));

// Premium Plans Management (Full CRUD for Super Admin)
const planBaseSchema = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  price: z.coerce.number().min(0).max(1000000),
  currency: z.string().trim().min(3).max(5).optional(),
  billingCycle: z.enum(Object.values(BILLING_CYCLES)).default(BILLING_CYCLES.MONTHLY),
  maxActiveSchemes: z.coerce.number().int().min(-1).max(10000),
  maxMembersPerScheme: z.coerce.number().int().min(-1).max(10000),
  luckyDrawEnabled: z.boolean().optional(),
  pdfReportsEnabled: z.boolean().optional(),
  features: z.array(z.string().trim().min(1).max(160)).optional(),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

router.get('/plans', asyncHandler(adminController.listPlans));

router.post(
  '/plans',
  validateRequest({
    body: z.object({
      planCode: z.string().trim().min(2).max(40),
      ...planBaseSchema,
    }),
  }),
  asyncHandler(adminController.createPlan)
);

router.patch(
  '/plans/:planId',
  validateRequest({
    params: z.object({ planId: objectIdSchema }),
    body: z.object({
      name: planBaseSchema.name.optional(),
      description: planBaseSchema.description,
      price: planBaseSchema.price.optional(),
      currency: planBaseSchema.currency,
      billingCycle: z.enum(Object.values(BILLING_CYCLES)).optional(),
      maxActiveSchemes: planBaseSchema.maxActiveSchemes.optional(),
      maxMembersPerScheme: planBaseSchema.maxMembersPerScheme.optional(),
      luckyDrawEnabled: planBaseSchema.luckyDrawEnabled,
      pdfReportsEnabled: planBaseSchema.pdfReportsEnabled,
      features: planBaseSchema.features,
      isPopular: planBaseSchema.isPopular,
      isActive: planBaseSchema.isActive,
    }),
  }),
  asyncHandler(adminController.updatePlan)
);

router.delete(
  '/plans/:planId',
  validateRequest({
    params: z.object({ planId: objectIdSchema }),
  }),
  asyncHandler(adminController.deletePlan)
);

export default router;

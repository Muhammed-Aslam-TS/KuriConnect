import { Router } from 'express';
import { z } from 'zod';
import {
  BILLING_CYCLES,
  CANCELLATION_STATUS,
  COMPLIANCE_STATUS,
  DRAW_STATUS,
  KYC_STATUS,
  PRIZE_FORMULAS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
  TRANSACTION_STATUS,
  USER_STATUS,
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

const jurisdictionBodySchema = z.object({
  jurisdictionCode: z.string().trim().min(2).max(20).optional(),
  name: z.string().trim().min(2).max(160),
  permittedModes: z.array(z.enum(Object.values(SCHEME_MODES))).min(1),
  requiresGovernmentPermit: z.boolean().optional().default(false),
  requiresSecurityDeposit: z.boolean().optional().default(false),
  maxCommissionPercent: z.coerce.number().min(0).max(20),
  regulatoryNotes: z.string().trim().max(1000).optional(),
  isActive: z.boolean().optional().default(true),
});

router.post(
  '/jurisdictions',
  validateRequest({
    body: jurisdictionBodySchema.extend({
      jurisdictionCode: z.string().trim().min(2).max(20),
    }),
  }),
  asyncHandler(adminController.upsertJurisdiction)
);

router.put(
  '/jurisdictions/:code',
  validateRequest({
    params: z.object({ code: z.string().trim().min(2).max(20) }),
    body: jurisdictionBodySchema,
  }),
  asyncHandler(adminController.upsertJurisdiction)
);

router.patch(
  '/jurisdictions/:code',
  validateRequest({
    params: z.object({ code: z.string().trim().min(2).max(20) }),
    body: jurisdictionBodySchema,
  }),
  asyncHandler(adminController.upsertJurisdiction)
);

router.get('/templates', asyncHandler(adminController.listTemplates));

const templateDefaultRulesSchema = z
  .object({
    allowDuplicateWinners: z.boolean().optional(),
    minPaidInstallmentsForEligibility: z.coerce.number().int().min(0).optional(),
    requireZeroArrears: z.boolean().optional(),
    graceCycles: z.coerce.number().int().min(0).optional(),
    prizeCalculationFormula: z.enum(Object.values(PRIZE_FORMULAS)).optional(),
    minAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
    maxAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
  })
  .optional();

router.post(
  '/templates',
  validateRequest({
    body: z.object({
      templateCode: z.string().trim().min(2).max(60),
      name: z.string().trim().min(2).max(160),
      version: z.string().trim().min(1).max(30).optional(),
      supportedModes: z.array(z.enum(Object.values(SCHEME_MODES))).min(1),
      agreementSummary: z.string().trim().min(5).max(2000),
      defaultRules: templateDefaultRulesSchema,
    }),
  }),
  asyncHandler(adminController.createTemplate)
);

router.patch(
  '/templates/:templateId',
  validateRequest({
    params: z.object({ templateId: objectIdSchema }),
    body: z.object({
      name: z.string().trim().min(2).max(160).optional(),
      version: z.string().trim().min(1).max(30).optional(),
      supportedModes: z.array(z.enum(Object.values(SCHEME_MODES))).min(1).optional(),
      agreementSummary: z.string().trim().min(5).max(2000).optional(),
      defaultRules: templateDefaultRulesSchema,
      isActive: z.boolean().optional(),
    }),
  }),
  asyncHandler(adminController.updateTemplate)
);

router.patch(
  '/hosts/:hostId',
  validateRequest({
    params: z.object({ hostId: objectIdSchema }),
    body: z.object({
      fullName: z.string().trim().min(2).max(120).optional(),
      phone: z.string().trim().min(7).max(20).optional(),
      status: z.enum(Object.values(USER_STATUS)).optional(),
      businessName: z.string().trim().min(2).max(160).optional(),
      jurisdiction: z.string().trim().min(2).max(20).optional(),
      licenseNumber: z.string().trim().max(80).optional(),
      kycStatus: z.enum(Object.values(KYC_STATUS)).optional(),
      kycNotes: z.string().trim().max(500).optional(),
      planCode: z.string().trim().min(2).max(40).optional(),
      planId: objectIdSchema.optional(),
    }),
  }),
  asyncHandler(adminController.updateHost)
);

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

router.patch(
  '/payments/:paymentId',
  validateRequest({
    params: z.object({ paymentId: objectIdSchema }),
    body: z.object({
      status: z.enum(Object.values(TRANSACTION_STATUS)).optional(),
      razorpayPaymentId: z.string().trim().max(120).optional(),
      failureReason: z.string().trim().max(500).optional(),
      adminNote: z.string().trim().max(500).optional(),
    }),
  }),
  asyncHandler(paymentController.updateAdminPayment)
);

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

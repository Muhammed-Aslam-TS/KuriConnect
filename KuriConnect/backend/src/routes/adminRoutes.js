import { Router } from 'express';
import { z } from 'zod';
import {
  AUCTION_TIEBREAK_MODES,
  CANCELLATION_STATUS,
  COMPLIANCE_DECISIONS,
  COMPLIANCE_STATUS,
  DRAW_STATUS,
  PRIZE_FORMULAS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
} from '../config/constants.js';
import * as adminController from '../controllers/adminController.js';
import * as luckyDrawController from '../controllers/luckyDrawController.js';
import { authenticateJWT, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// All /api/v1/admin/* endpoints are strictly restricted to SUPER_ADMIN
router.use(authenticateJWT, requireRole(ROLES.SUPER_ADMIN));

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

router.post(
  '/schemes/:schemeId/compliance-review',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    body: z.object({
      legalPermitNumber: z.string().trim().max(100).optional(),
      documentUrls: z.array(z.string().trim().max(500)).optional(),
      checklist: z.object({
        hostKycVerified: z.boolean(),
        schemeAgreementSigned: z.boolean(),
        jurisdictionDrawPermitted: z.boolean(),
        escrowOrSecurityDepositVerified: z.boolean(),
      }),
      decision: z.enum([
        COMPLIANCE_DECISIONS.APPROVED,
        COMPLIANCE_DECISIONS.REJECTED,
        COMPLIANCE_DECISIONS.REVOKED,
      ]),
      notes: z.string().trim().max(1000).optional(),
    }),
  }),
  asyncHandler(adminController.reviewCompliance)
);

router.get(
  '/compliance-checks',
  validateRequest({
    query: z.object({ schemeId: objectIdSchema.optional() }),
  }),
  asyncHandler(adminController.listComplianceChecks)
);

router.get('/jurisdictions', asyncHandler(adminController.listJurisdictions));

router.put(
  '/jurisdictions/:code',
  validateRequest({
    params: z.object({ code: z.string().trim().min(2).max(20) }),
    body: z.object({
      name: z.string().trim().min(2).max(160),
      permittedModes: z.array(z.enum(Object.values(SCHEME_MODES))).min(1),
      requiresGovernmentPermit: z.boolean().default(true),
      requiresSecurityDeposit: z.boolean().default(true),
      maxCommissionPercent: z.coerce.number().min(0).max(25),
      regulatoryNotes: z.string().trim().max(1000).optional(),
      isActive: z.boolean().optional(),
    }),
  }),
  asyncHandler(adminController.upsertJurisdiction)
);

router.get('/templates', asyncHandler(adminController.listTemplates));

router.post(
  '/templates',
  validateRequest({
    body: z.object({
      templateCode: z.string().trim().min(3).max(60),
      name: z.string().trim().min(3).max(160),
      version: z.string().trim().min(1).max(20).optional(),
      supportedModes: z.array(z.enum(Object.values(SCHEME_MODES))).min(1),
      agreementSummary: z.string().trim().min(5).max(2000),
      defaultRules: z
        .object({
          allowDuplicateWinners: z.boolean().optional(),
          minPaidInstallmentsForEligibility: z.number().int().min(0).optional(),
          requireZeroArrears: z.boolean().optional(),
          graceCycles: z.number().int().min(0).optional(),
          prizeCalculationFormula: z.enum(Object.values(PRIZE_FORMULAS)).optional(),
          minAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
          maxAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
          auctionTieBreakMode: z.enum(Object.values(AUCTION_TIEBREAK_MODES)).optional(),
        })
        .optional(),
    }),
  }),
  asyncHandler(adminController.createTemplate)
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

router.post(
  '/cancellations/:requestId/resolve',
  validateRequest({
    params: z.object({ requestId: objectIdSchema }),
    body: z.object({
      decision: z.enum([CANCELLATION_STATUS.APPROVED, CANCELLATION_STATUS.REJECTED]),
      reviewNotes: z.string().trim().max(1000).optional(),
    }),
  }),
  asyncHandler(luckyDrawController.resolveCancellation)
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

export default router;

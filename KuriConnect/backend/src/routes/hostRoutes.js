import { Router } from 'express';
import { z } from 'zod';
import {
  AUCTION_TIEBREAK_MODES,
  CANCELLATION_REASON_CODES,
  PAYMENT_PURPOSES,
  PRIZE_FORMULAS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
} from '../config/constants.js';
import * as hostController from '../controllers/hostController.js';
import * as luckyDrawController from '../controllers/luckyDrawController.js';
import * as paymentController from '../controllers/paymentController.js';
import { authenticateJWT, requireRole, requireVerifiedHost } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// Strictly for verified CHITTY_HOST accounts (no member app access)
router.use(authenticateJWT, requireRole(ROLES.CHITTY_HOST), requireVerifiedHost);

router.get('/overview', asyncHandler(hostController.getOverview));
router.get('/reference-data', asyncHandler(hostController.getReferenceData));
router.get('/plans', asyncHandler(hostController.listPlans));
router.post(
  '/plans/subscribe',
  validateRequest({
    body: z
      .object({
        planId: objectIdSchema.optional(),
        planCode: z.string().trim().min(2).max(40).optional(),
      })
      .refine((b) => Boolean(b.planId || b.planCode), {
        message: 'Either planId or planCode is required',
      }),
  }),
  asyncHandler(hostController.subscribePlan)
);

// Razorpay Payment Order, Verification & History
router.get('/payments', asyncHandler(paymentController.listHostPayments));

router.post(
  '/payments/razorpay/create-order',
  validateRequest({
    body: z
      .object({
        purpose: z.enum(Object.values(PAYMENT_PURPOSES)),
        planId: objectIdSchema.optional(),
        planCode: z.string().trim().min(2).max(40).optional(),
        schemeId: objectIdSchema.optional(),
        memberId: objectIdSchema.optional(),
        cycleNumber: z.coerce.number().int().min(1).optional(),
      })
      .superRefine((data, ctx) => {
        if (data.purpose === PAYMENT_PURPOSES.PLAN_SUBSCRIPTION) {
          if (!data.planId && !data.planCode) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'planId or planCode is required for PLAN_SUBSCRIPTION',
            });
          }
        } else if (data.purpose === PAYMENT_PURPOSES.INSTALLMENT_PAYMENT) {
          if (!data.schemeId || !data.memberId || !data.cycleNumber) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'schemeId, memberId, and cycleNumber are required for INSTALLMENT_PAYMENT',
            });
          }
        }
      }),
  }),
  asyncHandler(paymentController.createOrder)
);

router.post(
  '/payments/razorpay/verify',
  validateRequest({
    body: z.object({
      razorpayOrderId: z.string().trim().min(5).max(120),
      razorpayPaymentId: z.string().trim().min(5).max(120),
      razorpaySignature: z.string().trim().min(16).max(256),
    }),
  }),
  asyncHandler(paymentController.verifyPayment)
);

router.get(
  '/schemes',
  validateRequest({
    query: z.object({
      status: z.enum(Object.values(SCHEME_STATUS)).optional(),
      mode: z.enum(Object.values(SCHEME_MODES)).optional(),
    }),
  }),
  asyncHandler(hostController.listSchemes)
);

router.post(
  '/schemes',
  validateRequest({
    body: z.object({
      schemeCode: z.string().trim().min(3).max(40),
      title: z.string().trim().min(3).max(160),
      description: z.string().trim().max(1000).optional(),
      mode: z.enum(Object.values(SCHEME_MODES)),
      jurisdiction: z.string().trim().min(2).max(20),
      totalValue: z.coerce.number().positive(),
      memberCapacity: z.coerce.number().int().min(2).max(500),
      totalCycles: z.coerce.number().int().min(1).max(500).optional(),
      installmentAmount: z.coerce.number().positive().optional(),
      commissionPercent: z.coerce.number().min(0).max(20).optional().default(0),
      serviceCharge: z.coerce.number().min(0).optional().default(0),
      paymentDueDayOfMonth: z.coerce.number().int().min(1).max(31).optional().default(10),
      templateId: objectIdSchema.optional(),
      rules: z
        .object({
          allowDuplicateWinners: z.boolean().optional(),
          minPaidInstallmentsForEligibility: z.coerce.number().int().min(0).optional(),
          requireZeroArrears: z.boolean().optional(),
          graceCycles: z.coerce.number().int().min(0).optional(),
          prizeCalculationFormula: z.enum(Object.values(PRIZE_FORMULAS)).optional(),
          minAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
          maxAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
          auctionTieBreakMode: z.enum(Object.values(AUCTION_TIEBREAK_MODES)).optional(),
          agreementTextSnapshot: z.string().trim().max(2000).optional(),
        })
        .optional(),
    }),
  }),
  asyncHandler(hostController.createScheme)
);

router.patch(
  '/schemes/:schemeId',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    body: z
      .object({
        title: z.string().trim().min(3).max(160).optional(),
        description: z.string().trim().max(1000).optional(),
        mode: z.enum(Object.values(SCHEME_MODES)).optional(),
        jurisdiction: z.string().trim().min(2).max(20).optional(),
        totalValue: z.coerce.number().positive().optional(),
        memberCapacity: z.coerce.number().int().min(2).max(500).optional(),
        totalCycles: z.coerce.number().int().min(1).max(500).optional(),
        installmentAmount: z.coerce.number().positive().optional(),
        commissionPercent: z.coerce.number().min(0).max(20).optional(),
        serviceCharge: z.coerce.number().min(0).optional(),
        paymentDueDayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
        status: z.enum(Object.values(SCHEME_STATUS)).optional(),
        rules: z
          .object({
            allowDuplicateWinners: z.boolean().optional(),
            minPaidInstallmentsForEligibility: z.coerce.number().int().min(0).optional(),
            requireZeroArrears: z.boolean().optional(),
            graceCycles: z.coerce.number().int().min(0).optional(),
            prizeCalculationFormula: z.enum(Object.values(PRIZE_FORMULAS)).optional(),
            minAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
            maxAuctionDiscountPercent: z.coerce.number().min(0).max(100).optional(),
            auctionTieBreakMode: z.enum(Object.values(AUCTION_TIEBREAK_MODES)).optional(),
            agreementTextSnapshot: z.string().trim().max(2000).optional(),
          })
          .optional(),
      })
      .refine((b) => Object.keys(b).length > 0, {
        message: 'At least one field must be provided to update the scheme',
      }),
  }),
  asyncHandler(hostController.updateScheme)
);

router.post(
  '/schemes/:schemeId/submit-compliance',
  validateRequest({ params: z.object({ schemeId: objectIdSchema }) }),
  asyncHandler(hostController.submitCompliance)
);

router.get(
  '/schemes/:schemeId/members',
  validateRequest({ params: z.object({ schemeId: objectIdSchema }) }),
  asyncHandler(hostController.listMembers)
);

router.post(
  '/schemes/:schemeId/members',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    body: z.object({
      memberNumber: z.string().trim().min(1).max(30),
      fullName: z.string().trim().min(2).max(120),
      phone: z.string().trim().min(7).max(20),
      kycReference: z.string().trim().max(100).optional(),
    }),
  }),
  asyncHandler(hostController.addMember)
);

router.get(
  '/schemes/:schemeId/installments',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    query: z.object({ cycle: z.coerce.number().int().min(1).optional() }),
  }),
  asyncHandler(hostController.listInstallments)
);

router.post(
  '/schemes/:schemeId/installments/record',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    body: z.object({
      memberId: objectIdSchema,
      cycleNumber: z.coerce.number().int().min(1),
      amountPaid: z.coerce.number().min(0),
      receiptReference: z.string().trim().max(100).optional(),
    }),
  }),
  asyncHandler(hostController.recordInstallment)
);

router.get(
  '/schemes/:schemeId/auctions',
  validateRequest({ params: z.object({ schemeId: objectIdSchema }) }),
  asyncHandler(hostController.listAuctions)
);

router.post(
  '/schemes/:schemeId/auctions/open',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    body: z.object({ cycleNumber: z.coerce.number().int().min(1) }),
  }),
  asyncHandler(hostController.openAuction)
);

router.post(
  '/schemes/:schemeId/auctions/:auctionId/bid',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema, auctionId: objectIdSchema }),
    body: z.object({
      memberId: objectIdSchema,
      bidDiscountPercent: z.coerce.number().min(0).max(100),
    }),
  }),
  asyncHandler(hostController.submitBid)
);

router.post(
  '/schemes/:schemeId/auctions/:auctionId/finalize',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema, auctionId: objectIdSchema }),
  }),
  asyncHandler(hostController.finalizeAuction)
);

// Lucky Draw Module APIs (Server-Side CSPRNG Selection & Anti-Respin)
router.get(
  '/schemes/:schemeId/lucky-draw/eligible-members',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    query: z.object({ cycle: z.coerce.number().int().min(1).optional() }),
  }),
  asyncHandler(luckyDrawController.getEligibleMembers)
);

router.post(
  '/schemes/:schemeId/lucky-draw/execute',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
    body: z.object({
      cycleNumber: z.coerce.number().int().min(1).optional(),
      idempotencyKey: z.string().trim().min(8).max(120).optional(),
    }),
  }),
  asyncHandler(luckyDrawController.executeDraw)
);

router.get(
  '/schemes/:schemeId/lucky-draw/history',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
  }),
  asyncHandler(luckyDrawController.getHostDrawHistory)
);

router.get(
  '/schemes/:schemeId/lucky-draw/history/csv',
  validateRequest({
    params: z.object({ schemeId: objectIdSchema }),
  }),
  asyncHandler(luckyDrawController.downloadSchemeHistoryCsv)
);

router.get(
  '/lucky-draw/:drawSessionId',
  validateRequest({
    params: z.object({ drawSessionId: z.string().trim().min(5).max(80) }),
  }),
  asyncHandler(luckyDrawController.getDrawDetail)
);

router.post(
  '/lucky-draw/:drawSessionId/cancellation-request',
  validateRequest({
    params: z.object({ drawSessionId: z.string().trim().min(5).max(80) }),
    body: z.object({
      reasonCode: z.enum(Object.values(CANCELLATION_REASON_CODES)),
      reasonDetails: z.string().trim().min(10).max(1500),
      evidenceUrls: z.array(z.string().trim().max(500)).optional(),
    }),
  }),
  asyncHandler(luckyDrawController.submitCancellationRequest)
);

export default router;

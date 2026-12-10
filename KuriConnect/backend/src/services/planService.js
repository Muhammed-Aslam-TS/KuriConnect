import {
  AUTH_AUDIT_EVENTS,
  BILLING_CYCLES,
  ERROR_CODES,
  ROLES,
  SCHEME_STATUS,
} from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { getEnv } from '../config/env.js';
import { PremiumPlan, Scheme, User } from '../models/index.js';
import { decimalToString } from '../utils/decimal.js';
import { recordAuthAudit } from './auditService.js';

export function computePlanExpiry(billingCycle, fromDate = new Date()) {
  const base = new Date(fromDate);
  switch (billingCycle) {
    case BILLING_CYCLES.MONTHLY:
      return new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
    case BILLING_CYCLES.QUARTERLY:
      return new Date(base.getTime() + 90 * 24 * 60 * 60 * 1000);
    case BILLING_CYCLES.YEARLY:
      return new Date(base.getTime() + 365 * 24 * 60 * 60 * 1000);
    case BILLING_CYCLES.LIFETIME:
    default:
      return null;
  }
}

/**
 * Resolves the Host's active PremiumPlan (falling back to the lowest-priced active
 * plan if none is assigned yet, or null if no plans exist in the database).
 */
export async function resolveHostPlan(hostId) {
  const user = await User.findById(hostId);
  if (!user) {
    throw new AppError('Host account not found', 404, ERROR_CODES.NOT_FOUND);
  }

  let plan = null;
  if (user.subscription?.planId) {
    plan = await PremiumPlan.findById(user.subscription.planId);
  }

  if (!plan && user.subscription?.planCode) {
    plan = await PremiumPlan.findOne({ planCode: user.subscription.planCode });
  }

  if (!plan) {
    plan = await PremiumPlan.findOne({ isActive: true }).sort({ price: 1, createdAt: 1 });
    if (plan && !user.subscription?.planId && user.role === ROLES.CHITTY_HOST) {
      user.subscription = {
        planId: plan._id,
        planCode: plan.planCode,
        planName: plan.name,
        billingCycle: plan.billingCycle,
        status: 'ACTIVE',
        subscribedAt: new Date(),
        expiresAt: computePlanExpiry(plan.billingCycle),
      };
      await user.save();
    }
  }

  return { user, plan };
}

export async function getHostSubscriptionSummary(hostId) {
  const [{ user, plan }, activeSchemesCount] = await Promise.all([
    resolveHostPlan(hostId),
    Scheme.countDocuments({ hostId, status: SCHEME_STATUS.ACTIVE }),
  ]);

  if (!plan) {
    return {
      hasPlan: false,
      plan: null,
      subscription: user.subscription || null,
      usage: {
        activeSchemesCount,
        maxActiveSchemes: -1,
        maxMembersPerScheme: -1,
        luckyDrawEnabled: true,
        pdfReportsEnabled: true,
      },
    };
  }

  return {
    hasPlan: true,
    plan: plan.toJSON(),
    subscription: user.subscription || {
      planId: plan._id,
      planCode: plan.planCode,
      planName: plan.name,
      billingCycle: plan.billingCycle,
      status: 'ACTIVE',
    },
    usage: {
      activeSchemesCount,
      maxActiveSchemes: plan.maxActiveSchemes,
      maxMembersPerScheme: plan.maxMembersPerScheme,
      luckyDrawEnabled: plan.luckyDrawEnabled !== false,
      pdfReportsEnabled: plan.pdfReportsEnabled !== false,
    },
  };
}

export async function assertCanCreateScheme(hostId, memberCapacity) {
  const summary = await getHostSubscriptionSummary(hostId);
  if (!summary.hasPlan) return summary;

  const { maxActiveSchemes, maxMembersPerScheme, activeSchemesCount } = summary.usage;
  if (maxActiveSchemes !== -1 && activeSchemesCount >= maxActiveSchemes) {
    throw new AppError(
      `Your ${summary.plan.name} plan allows up to ${maxActiveSchemes} active scheme(s). Upgrade your Premium Plan to create more.`,
      403,
      ERROR_CODES.PLAN_LIMIT_REACHED
    );
  }

  if (maxMembersPerScheme !== -1 && Number(memberCapacity) > maxMembersPerScheme) {
    throw new AppError(
      `Member capacity (${memberCapacity}) exceeds your ${summary.plan.name} plan limit of ${maxMembersPerScheme} members per scheme.`,
      403,
      ERROR_CODES.PLAN_LIMIT_REACHED
    );
  }

  return summary;
}

export async function assertCanEnrollMember(hostId, currentActiveMemberCount) {
  const summary = await getHostSubscriptionSummary(hostId);
  if (!summary.hasPlan) return summary;

  const { maxMembersPerScheme } = summary.usage;
  if (maxMembersPerScheme !== -1 && currentActiveMemberCount >= maxMembersPerScheme) {
    throw new AppError(
      `Your ${summary.plan.name} plan allows up to ${maxMembersPerScheme} members per scheme. Upgrade your Premium Plan to enroll more.`,
      403,
      ERROR_CODES.PLAN_LIMIT_REACHED
    );
  }

  return summary;
}

export async function assertLuckyDrawFeatureAllowed(hostId) {
  const summary = await getHostSubscriptionSummary(hostId);
  if (summary.hasPlan && !summary.usage.luckyDrawEnabled) {
    throw new AppError(
      `Lucky Draw is not included in your ${summary.plan.name} plan. Upgrade your Premium Plan to run Lucky Draws.`,
      403,
      ERROR_CODES.PLAN_FEATURE_LOCKED
    );
  }
  return summary;
}

export async function assertPdfReportFeatureAllowed(hostId) {
  const summary = await getHostSubscriptionSummary(hostId);
  if (summary.hasPlan && !summary.usage.pdfReportsEnabled) {
    throw new AppError(
      `PDF Certificates are not included in your ${summary.plan.name} plan. Upgrade your Premium Plan to download PDF reports.`,
      403,
      ERROR_CODES.PLAN_FEATURE_LOCKED
    );
  }
  return summary;
}

export async function subscribeHostToPlan(
  hostId,
  { planId, planCode },
  req = null,
  { fromVerifiedGateway = false } = {}
) {
  const query = planId ? { _id: planId, isActive: true } : { planCode: planCode?.toUpperCase(), isActive: true };
  const plan = await PremiumPlan.findOne(query);
  if (!plan) {
    throw new AppError('Active premium plan not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const env = getEnv();
  const priceNum = Number(decimalToString(plan.price) || 0);
  if (
    priceNum > 0 &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET &&
    !fromVerifiedGateway
  ) {
    throw new AppError(
      'Paid plans require Razorpay checkout and signature verification.',
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const user = await User.findById(hostId);
  if (!user || user.role !== ROLES.CHITTY_HOST) {
    throw new AppError('Chitty Host account not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const now = new Date();
  user.subscription = {
    planId: plan._id,
    planCode: plan.planCode,
    planName: plan.name,
    billingCycle: plan.billingCycle,
    status: 'ACTIVE',
    subscribedAt: now,
    expiresAt: computePlanExpiry(plan.billingCycle, now),
  };
  await user.save();

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.PLAN_SUBSCRIBED,
    actorId: user._id,
    targetUserId: user._id,
    email: user.email,
    role: user.role,
    req,
    metadata: { planId: plan._id.toString(), planCode: plan.planCode, price: plan.toJSON().price },
  });

  const summary = await getHostSubscriptionSummary(hostId);
  return { user: user.toJSON(), ...summary };
}

import {
  AUTH_AUDIT_EVENTS,
  COMPLIANCE_DECISIONS,
  COMPLIANCE_STATUS,
  ERROR_CODES,
  KYC_STATUS,
  PRIZE_FORMULAS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
  USER_STATUS,
} from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  AuthAuditLog,
  ComplianceCheck,
  DrawAuditLog,
  DrawCancellationRequest,
  DrawSession,
  Installment,
  JurisdictionRule,
  PremiumPlan,
  RefreshToken,
  Scheme,
  SchemeTemplate,
  User,
} from '../models/index.js';
import { decimalToString, toDecimal128 } from '../utils/decimal.js';
import { recordAuthAudit } from './auditService.js';
import { subscribeHostToPlan } from './planService.js';

/**
 * Computes Super Admin dashboard KPIs, green chart datasets, and recent audit highlights.
 */
export async function getAdminOverview() {
  const [
    totalHosts,
    activeHosts,
    pendingHosts,
    totalSchemes,
    activeSchemes,
    pendingComplianceCount,
    finalizedDraws,
    pendingCancellations,
    schemes,
    recentAuthAudits,
    recentDrawAudits,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.CHITTY_HOST }),
    User.countDocuments({ role: ROLES.CHITTY_HOST, status: USER_STATUS.ACTIVE }),
    User.countDocuments({ role: ROLES.CHITTY_HOST, status: USER_STATUS.PENDING_APPROVAL }),
    Scheme.countDocuments(),
    Scheme.countDocuments({ status: SCHEME_STATUS.ACTIVE, liveOperationsEnabled: true }),
    Scheme.countDocuments({ complianceStatus: COMPLIANCE_STATUS.PENDING_REVIEW }),
    DrawSession.countDocuments({ status: 'FINALIZED' }),
    DrawCancellationRequest.countDocuments({ status: 'PENDING_SUPER_ADMIN' }),
    Scheme.find({}, 'totalValue mode complianceStatus jurisdiction createdAt').lean(),
    AuthAuditLog.find({}).sort({ createdAt: -1 }).limit(6).lean(),
    DrawAuditLog.find({}).sort({ createdAt: -1 }).limit(6).lean(),
  ]);

  let totalPortfolioValue = 0;
  const modeBreakdown = { AUCTION: 0, DRAW: 0, HYBRID: 0 };
  const complianceBreakdown = {
    DRAFT: 0,
    PENDING_REVIEW: 0,
    APPROVED: 0,
    SUSPENDED: 0,
    EXPIRED: 0,
  };

  for (const s of schemes) {
    const val = Number(decimalToString(s.totalValue) || 0);
    totalPortfolioValue += val;
    if (modeBreakdown[s.mode] !== undefined) modeBreakdown[s.mode] += 1;
    if (complianceBreakdown[s.complianceStatus] !== undefined) {
      complianceBreakdown[s.complianceStatus] += 1;
    }
  }

  const installmentAgg = await Installment.aggregate([
    {
      $group: {
        _id: '$cycleNumber',
        collected: { $sum: { $toDouble: '$amountPaid' } },
        expected: { $sum: { $toDouble: '$amountDue' } },
      },
    },
    { $sort: { _id: 1 } },
    { $limit: 12 },
  ]);

  const collectionTrend = installmentAgg.map((row) => ({
    cycle: `Cycle ${row._id}`,
    collected: Number(row.collected.toFixed(2)),
    expected: Number(row.expected.toFixed(2)),
  }));

  return {
    kpis: {
      totalHosts,
      activeHosts,
      pendingHosts,
      totalSchemes,
      activeSchemes,
      pendingComplianceCount,
      finalizedDraws,
      pendingCancellations,
      totalPortfolioValue: totalPortfolioValue.toFixed(2),
    },
    charts: {
      modeBreakdown: Object.entries(modeBreakdown).map(([mode, count]) => ({ mode, count })),
      complianceBreakdown: Object.entries(complianceBreakdown).map(([status, count]) => ({
        status,
        count,
      })),
      collectionTrend,
    },
    recentActivity: {
      authAudits: recentAuthAudits,
      drawAudits: recentDrawAudits,
    },
  };
}

export async function listAllSchemes({ status, complianceStatus, mode, jurisdiction } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (complianceStatus) filter.complianceStatus = complianceStatus;
  if (mode) filter.mode = mode;
  if (jurisdiction) filter.jurisdiction = jurisdiction.toUpperCase();

  return Scheme.find(filter)
    .populate('hostId', 'fullName email phone status hostProfile')
    .sort({ createdAt: -1 });
}

/**
 * Super Admin legal & administrative compliance review for a scheme.
 */
export async function reviewSchemeCompliance(
  {
    schemeId,
    legalPermitNumber,
    documentUrls,
    checklist,
    decision,
    notes,
  },
  adminUser
) {
  const scheme = await Scheme.findById(schemeId).populate('hostId');
  if (!scheme) {
    throw new AppError('Scheme not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const host = scheme.hostId;
  const jurisdictionRule = await JurisdictionRule.findOne({
    jurisdictionCode: scheme.jurisdiction,
    isActive: true,
  });

  if (decision === COMPLIANCE_DECISIONS.APPROVED) {
    if (!host || host.status !== USER_STATUS.ACTIVE) {
      throw new AppError(
        'Cannot approve scheme compliance until the Chitty Host is ACTIVE',
        403,
        ERROR_CODES.COMPLIANCE_GATE_BLOCKED
      );
    }

    if (!jurisdictionRule || !jurisdictionRule.permittedModes.includes(scheme.mode)) {
      throw new AppError(
        `Mode ${scheme.mode} is not legally permitted in jurisdiction ${scheme.jurisdiction}`,
        403,
        ERROR_CODES.COMPLIANCE_GATE_BLOCKED
      );
    }

    if (
      !checklist?.hostKycVerified ||
      !checklist?.schemeAgreementSigned ||
      !checklist?.jurisdictionDrawPermitted ||
      !checklist?.escrowOrSecurityDepositVerified
    ) {
      throw new AppError(
        'All four legal and administrative compliance checks must pass before enabling live operations',
        400,
        ERROR_CODES.COMPLIANCE_GATE_BLOCKED
      );
    }
  }

  const check = await ComplianceCheck.create({
    schemeId: scheme._id,
    hostId: host._id,
    jurisdiction: scheme.jurisdiction,
    legalPermitNumber: legalPermitNumber || '',
    documentUrls: documentUrls || [],
    checklist,
    reviewedBy: adminUser._id,
    decision,
    notes: notes || '',
    reviewedAt: new Date(),
  });

  if (decision === COMPLIANCE_DECISIONS.APPROVED) {
    scheme.complianceStatus = COMPLIANCE_STATUS.APPROVED;
    scheme.status = SCHEME_STATUS.ACTIVE;
    scheme.liveOperationsEnabled = true;
  } else if (decision === COMPLIANCE_DECISIONS.REVOKED) {
    scheme.complianceStatus = COMPLIANCE_STATUS.SUSPENDED;
    scheme.liveOperationsEnabled = false;
  } else if (decision === COMPLIANCE_DECISIONS.REJECTED) {
    scheme.complianceStatus = COMPLIANCE_STATUS.DRAFT;
    scheme.liveOperationsEnabled = false;
  }

  await scheme.save();

  return { scheme, complianceCheck: check };
}

export async function listComplianceChecks(schemeId = null) {
  const filter = schemeId ? { schemeId } : {};
  return ComplianceCheck.find(filter)
    .populate('schemeId', 'schemeCode title mode jurisdiction complianceStatus liveOperationsEnabled')
    .populate('hostId', 'fullName email hostProfile')
    .populate('reviewedBy', 'fullName email')
    .sort({ createdAt: -1 });
}

export async function listJurisdictionRules() {
  return JurisdictionRule.find({}).sort({ jurisdictionCode: 1 });
}

export async function upsertJurisdictionRule(code, payload) {
  const normalizedCode = code.toUpperCase().trim();
  const update = {
    jurisdictionCode: normalizedCode,
    name: payload.name,
    permittedModes: payload.permittedModes,
    requiresGovernmentPermit: Boolean(payload.requiresGovernmentPermit ?? false),
    requiresSecurityDeposit: Boolean(payload.requiresSecurityDeposit ?? false),
    maxCommissionPercent: toDecimal128(payload.maxCommissionPercent),
    regulatoryNotes: payload.regulatoryNotes || '',
    isActive: payload.isActive ?? true,
  };

  return JurisdictionRule.findOneAndUpdate(
    { jurisdictionCode: normalizedCode },
    { $set: update },
    { new: true, upsert: true, runValidators: true }
  );
}

export async function listSchemeTemplates() {
  return SchemeTemplate.find({}).sort({ createdAt: -1 });
}

export async function createSchemeTemplate(payload) {
  const doc = await SchemeTemplate.create({
    templateCode: payload.templateCode.toUpperCase().trim(),
    name: payload.name,
    version: payload.version || '1.0.0',
    supportedModes: payload.supportedModes,
    agreementSummary: payload.agreementSummary,
    defaultRules: {
      ...payload.defaultRules,
      minAuctionDiscountPercent: toDecimal128(
        payload.defaultRules?.minAuctionDiscountPercent ?? '5.00'
      ),
      maxAuctionDiscountPercent: toDecimal128(
        payload.defaultRules?.maxAuctionDiscountPercent ?? '30.00'
      ),
    },
  });
  return doc;
}

export async function updateSchemeTemplate(templateId, payload) {
  const tpl = await SchemeTemplate.findById(templateId);
  if (!tpl) {
    throw new AppError('Scheme template not found', 404, ERROR_CODES.NOT_FOUND);
  }

  if (payload.name !== undefined) tpl.name = payload.name.trim();
  if (payload.version !== undefined) tpl.version = payload.version.trim();
  if (payload.supportedModes !== undefined) tpl.supportedModes = payload.supportedModes;
  if (payload.agreementSummary !== undefined) {
    tpl.agreementSummary = payload.agreementSummary.trim();
  }
  if (payload.isActive !== undefined) tpl.isActive = payload.isActive;

  if (payload.defaultRules) {
    const dr = tpl.defaultRules || {};
    if (payload.defaultRules.allowDuplicateWinners !== undefined) {
      dr.allowDuplicateWinners = payload.defaultRules.allowDuplicateWinners;
    }
    if (payload.defaultRules.minPaidInstallmentsForEligibility !== undefined) {
      dr.minPaidInstallmentsForEligibility =
        payload.defaultRules.minPaidInstallmentsForEligibility;
    }
    if (payload.defaultRules.requireZeroArrears !== undefined) {
      dr.requireZeroArrears = payload.defaultRules.requireZeroArrears;
    }
    if (payload.defaultRules.graceCycles !== undefined) {
      dr.graceCycles = payload.defaultRules.graceCycles;
    }
    if (payload.defaultRules.prizeCalculationFormula !== undefined) {
      dr.prizeCalculationFormula = payload.defaultRules.prizeCalculationFormula;
    }
    if (payload.defaultRules.minAuctionDiscountPercent !== undefined) {
      dr.minAuctionDiscountPercent = toDecimal128(
        payload.defaultRules.minAuctionDiscountPercent
      );
    }
    if (payload.defaultRules.maxAuctionDiscountPercent !== undefined) {
      dr.maxAuctionDiscountPercent = toDecimal128(
        payload.defaultRules.maxAuctionDiscountPercent
      );
    }
    if (payload.defaultRules.auctionTieBreakMode !== undefined) {
      dr.auctionTieBreakMode = payload.defaultRules.auctionTieBreakMode;
    }
    tpl.defaultRules = dr;
  }

  await tpl.save();
  return tpl;
}

export async function updateHostByAdmin(hostId, payload, adminUser, req = null) {
  const host = await User.findOne({ _id: hostId, role: ROLES.CHITTY_HOST });
  if (!host) {
    throw new AppError('Chitty Host account not found', 404, ERROR_CODES.NOT_FOUND);
  }

  if (payload.fullName !== undefined) host.fullName = payload.fullName.trim();
  if (payload.phone !== undefined) host.phone = payload.phone.trim();
  if (payload.status !== undefined) host.status = payload.status;

  host.hostProfile = host.hostProfile || {};
  if (payload.businessName !== undefined) {
    host.hostProfile.businessName = payload.businessName.trim();
  }
  if (payload.jurisdiction !== undefined) {
    host.hostProfile.jurisdiction = payload.jurisdiction.toUpperCase().trim();
  }
  if (payload.licenseNumber !== undefined) {
    host.hostProfile.licenseNumber = payload.licenseNumber.trim();
  }
  if (payload.kycStatus !== undefined) {
    host.hostProfile.kycStatus = payload.kycStatus;
    if (payload.kycStatus === KYC_STATUS.VERIFIED) {
      host.hostProfile.verifiedAt = new Date();
      host.hostProfile.verifiedBy = adminUser._id;
    }
  }
  if (payload.kycNotes !== undefined) {
    host.hostProfile.kycNotes = payload.kycNotes.trim();
  }

  await host.save();

  if (host.status === USER_STATUS.SUSPENDED) {
    await RefreshToken.updateMany(
      { userId: host._id, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: 'HOST_SUSPENDED',
        },
      }
    );
  }

  if (payload.planCode || payload.planId) {
    await subscribeHostToPlan(
      host._id,
      { planId: payload.planId, planCode: payload.planCode },
      req,
      { fromVerifiedGateway: true }
    );
  }

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.HOST_STATUS_UPDATED,
    actorId: adminUser._id,
    targetUserId: host._id,
    email: host.email,
    role: host.role,
    req,
    metadata: {
      status: host.status,
      kycStatus: host.hostProfile?.kycStatus,
      planCode: payload.planCode || host.subscription?.planCode,
    },
  });

  return User.findById(host._id);
}

export async function listDrawSessionsAdmin({ status, schemeId } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (schemeId) filter.schemeId = schemeId;

  return DrawSession.find(filter)
    .populate('schemeId', 'schemeCode title mode jurisdiction')
    .populate('hostId', 'fullName email hostProfile')
    .sort({ finalizedAt: -1 })
    .limit(100);
}

export async function listCancellationRequestsAdmin({ status } = {}) {
  const filter = status ? { status } : {};
  return DrawCancellationRequest.find(filter)
    .populate('schemeId', 'schemeCode title')
    .populate('requestedBy', 'fullName email')
    .populate('reviewedBy', 'fullName email')
    .sort({ createdAt: -1 });
}

export async function listAuditLogsAdmin({ type = 'ALL', limit = 50 } = {}) {
  const cappedLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const [drawLogs, authLogs] = await Promise.all([
    type === 'AUTH'
      ? []
      : DrawAuditLog.find({})
          .populate('schemeId', 'schemeCode title')
          .populate('actorId', 'fullName email role')
          .sort({ createdAt: -1 })
          .limit(cappedLimit)
          .lean(),
    type === 'DRAW'
      ? []
      : AuthAuditLog.find({})
          .populate('actorId', 'fullName email role')
          .sort({ createdAt: -1 })
          .limit(cappedLimit)
          .lean(),
  ]);

  return { drawLogs, authLogs };
}

export async function listPremiumPlansAdmin() {
  return PremiumPlan.find({}).sort({ price: 1, createdAt: -1 });
}

export async function createPremiumPlan(payload) {
  const planCode = payload.planCode.toUpperCase().trim();
  const existing = await PremiumPlan.findOne({ planCode });
  if (existing) {
    throw new AppError(`Plan code ${planCode} already exists`, 409, ERROR_CODES.CONFLICT);
  }
  return PremiumPlan.create({
    planCode,
    name: payload.name.trim(),
    description: payload.description || '',
    price: toDecimal128(payload.price),
    currency: (payload.currency || 'INR').toUpperCase(),
    billingCycle: payload.billingCycle,
    maxActiveSchemes: payload.maxActiveSchemes,
    maxMembersPerScheme: payload.maxMembersPerScheme,
    luckyDrawEnabled: payload.luckyDrawEnabled ?? true,
    pdfReportsEnabled: payload.pdfReportsEnabled ?? true,
    features: payload.features || [],
    isPopular: payload.isPopular ?? false,
    isActive: payload.isActive ?? true,
  });
}

export async function updatePremiumPlan(planId, payload) {
  const plan = await PremiumPlan.findById(planId);
  if (!plan) {
    throw new AppError('Premium plan not found', 404, ERROR_CODES.NOT_FOUND);
  }
  if (payload.name !== undefined) plan.name = payload.name.trim();
  if (payload.description !== undefined) plan.description = payload.description;
  if (payload.price !== undefined) plan.price = toDecimal128(payload.price);
  if (payload.currency !== undefined) plan.currency = payload.currency.toUpperCase();
  if (payload.billingCycle !== undefined) plan.billingCycle = payload.billingCycle;
  if (payload.maxActiveSchemes !== undefined) plan.maxActiveSchemes = payload.maxActiveSchemes;
  if (payload.maxMembersPerScheme !== undefined) plan.maxMembersPerScheme = payload.maxMembersPerScheme;
  if (payload.luckyDrawEnabled !== undefined) plan.luckyDrawEnabled = payload.luckyDrawEnabled;
  if (payload.pdfReportsEnabled !== undefined) plan.pdfReportsEnabled = payload.pdfReportsEnabled;
  if (payload.features !== undefined) plan.features = payload.features;
  if (payload.isPopular !== undefined) plan.isPopular = payload.isPopular;
  if (payload.isActive !== undefined) plan.isActive = payload.isActive;

  await plan.save();
  return plan;
}

export async function deletePremiumPlan(planId) {
  const deleted = await PremiumPlan.findByIdAndDelete(planId);
  if (!deleted) {
    throw new AppError('Premium plan not found', 404, ERROR_CODES.NOT_FOUND);
  }
  return deleted;
}

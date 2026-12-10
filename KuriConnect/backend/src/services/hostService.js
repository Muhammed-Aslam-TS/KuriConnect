import {
  AUCTION_STATUS,
  AUCTION_TIEBREAK_MODES,
  COMPLIANCE_STATUS,
  ERROR_CODES,
  MEMBER_STATUS,
  PAYMENT_STATUS,
  PRIZE_FORMULAS,
  SCHEME_MODES,
  SCHEME_STATUS,
} from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  Auction,
  DrawSession,
  Installment,
  JurisdictionRule,
  Member,
  PremiumPlan,
  Scheme,
  SchemeTemplate,
} from '../models/index.js';
import { decimalToString, toDecimal128 } from '../utils/decimal.js';
import {
  assertCanCreateScheme,
  assertCanEnrollMember,
  getHostSubscriptionSummary,
} from './planService.js';

function computeMonthlyDueDate(scheme, cycleNumber) {
  const base = scheme.startDate ? new Date(scheme.startDate) : new Date(scheme.createdAt || Date.now());
  const dueDay = Math.min(31, Math.max(1, Number(scheme.paymentDueDayOfMonth || 10)));
  const targetYear = base.getUTCFullYear();
  const targetMonthIndex = base.getUTCMonth() + (Math.max(1, Number(cycleNumber)) - 1);
  const firstOfTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex, 1));
  const lastDayOfMonth = new Date(
    Date.UTC(
      firstOfTargetMonth.getUTCFullYear(),
      firstOfTargetMonth.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();
  const clampedDay = Math.min(dueDay, lastDayOfMonth);
  return new Date(
    Date.UTC(
      firstOfTargetMonth.getUTCFullYear(),
      firstOfTargetMonth.getUTCMonth(),
      clampedDay,
      23,
      59,
      59
    )
  );
}

async function getOwnedScheme(schemeId, hostId) {
  const scheme = await Scheme.findOne({ _id: schemeId, hostId });
  if (!scheme) {
    throw new AppError('Scheme not found for this host', 404, ERROR_CODES.NOT_FOUND);
  }
  return scheme;
}

function assertLiveComplianceGate(scheme) {
  if (
    !scheme.liveOperationsEnabled ||
    scheme.complianceStatus !== COMPLIANCE_STATUS.APPROVED ||
    scheme.status !== SCHEME_STATUS.ACTIVE
  ) {
    throw new AppError(
      'Live operations are blocked until Super Admin compliance approval is granted',
      403,
      ERROR_CODES.COMPLIANCE_GATE_BLOCKED
    );
  }
}

export async function getHostOverview(hostId) {
  const schemes = await Scheme.find({ hostId }).sort({ createdAt: -1 });
  const schemeIds = schemes.map((s) => s._id);

  const [totalMembers, paidInstallments, cycleAgg, subscriptionSummary] = await Promise.all([
    Member.countDocuments({ hostId, status: MEMBER_STATUS.ACTIVE }),
    Installment.find({ schemeId: { $in: schemeIds }, paymentStatus: PAYMENT_STATUS.PAID }).lean(),
    Installment.aggregate([
      { $match: { schemeId: { $in: schemeIds } } },
      {
        $group: {
          _id: '$cycleNumber',
          collected: { $sum: { $toDouble: '$amountPaid' } },
          expected: { $sum: { $toDouble: '$amountDue' } },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 7 },
    ]),
    getHostSubscriptionSummary(hostId),
  ]);

  let totalPortfolioValue = 0;
  let activeSchemes = 0;
  let pendingComplianceSchemes = 0;

  for (const s of schemes) {
    totalPortfolioValue += Number(decimalToString(s.totalValue) || 0);
    if (s.status === SCHEME_STATUS.ACTIVE && s.liveOperationsEnabled) activeSchemes += 1;
    if (s.complianceStatus === COMPLIANCE_STATUS.PENDING_REVIEW) pendingComplianceSchemes += 1;
  }

  let totalCollected = 0;
  for (const inst of paidInstallments) {
    totalCollected += Number(decimalToString(inst.amountPaid) || 0);
  }

  const cycleTrend = cycleAgg.map((row) => ({
    cycleNumber: row._id,
    label: `C${row._id}`,
    collected: Number(row.collected.toFixed(2)),
    expected: Number(row.expected.toFixed(2)),
  }));

  return {
    kpis: {
      totalSchemes: schemes.length,
      activeSchemes,
      pendingComplianceSchemes,
      totalMembers,
      totalPortfolioValue: totalPortfolioValue.toFixed(2),
      totalCollected: totalCollected.toFixed(2),
    },
    subscriptionSummary,
    cycleTrend,
    recentSchemes: schemes.slice(0, 5),
  };
}

export async function getHostReferenceData(hostId = null) {
  const [jurisdictions, templates, plans, subscriptionSummary] = await Promise.all([
    JurisdictionRule.find({ isActive: true }).sort({ jurisdictionCode: 1 }),
    SchemeTemplate.find({ isActive: true }).sort({ name: 1 }),
    PremiumPlan.find({ isActive: true }).sort({ price: 1 }),
    hostId ? getHostSubscriptionSummary(hostId) : Promise.resolve(null),
  ]);
  return { jurisdictions, templates, plans, subscriptionSummary };
}

export async function listActivePremiumPlans(hostId = null) {
  const [plans, subscriptionSummary] = await Promise.all([
    PremiumPlan.find({ isActive: true }).sort({ price: 1 }),
    hostId ? getHostSubscriptionSummary(hostId) : Promise.resolve(null),
  ]);
  return { plans, subscriptionSummary };
}

export async function listHostSchemes(hostId, { status, mode } = {}) {
  const filter = { hostId };
  if (status) filter.status = status;
  if (mode) filter.mode = mode;
  return Scheme.find(filter).sort({ createdAt: -1 });
}

export async function createHostScheme(hostId, payload) {
  await assertCanCreateScheme(hostId, payload.memberCapacity);
  const jurisdiction = payload.jurisdiction.toUpperCase().trim();
  const rule = await JurisdictionRule.findOne({ jurisdictionCode: jurisdiction, isActive: true });
  if (!rule) {
    throw new AppError(
      `Jurisdiction ${jurisdiction} is not configured or active`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (!rule.permittedModes.includes(payload.mode)) {
    throw new AppError(
      `Scheme mode ${payload.mode} is not legally permitted in ${jurisdiction}`,
      403,
      ERROR_CODES.COMPLIANCE_GATE_BLOCKED
    );
  }

  const commissionPercent = Number(payload.commissionPercent ?? 0);
  const serviceCharge = Number(payload.serviceCharge ?? 0);
  const maxCommission = Number(decimalToString(rule.maxCommissionPercent) || 5);
  if (commissionPercent > maxCommission) {
    throw new AppError(
      `Commission ${commissionPercent}% exceeds jurisdiction cap of ${maxCommission}%`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  let template = null;
  if (payload.templateId) {
    template = await SchemeTemplate.findById(payload.templateId);
    if (!template) {
      throw new AppError('Referenced scheme template not found', 404, ERROR_CODES.NOT_FOUND);
    }
  }

  const totalValue = Number(payload.totalValue);
  const installmentAmount =
    payload.installmentAmount !== undefined
      ? Number(payload.installmentAmount)
      : totalValue / payload.memberCapacity;

  const mergedRules = {
    allowDuplicateWinners:
      payload.rules?.allowDuplicateWinners ??
      template?.defaultRules?.allowDuplicateWinners ??
      false,
    minPaidInstallmentsForEligibility:
      payload.rules?.minPaidInstallmentsForEligibility ??
      template?.defaultRules?.minPaidInstallmentsForEligibility ??
      1,
    requireZeroArrears:
      payload.rules?.requireZeroArrears ??
      template?.defaultRules?.requireZeroArrears ??
      true,
    graceCycles: payload.rules?.graceCycles ?? template?.defaultRules?.graceCycles ?? 0,
    prizeCalculationFormula:
      payload.rules?.prizeCalculationFormula ??
      template?.defaultRules?.prizeCalculationFormula ??
      (payload.mode === SCHEME_MODES.AUCTION
        ? PRIZE_FORMULAS.DISCOUNT_DIVIDEND
        : PRIZE_FORMULAS.FIXED_POOL),
    minAuctionDiscountPercent: toDecimal128(
      payload.rules?.minAuctionDiscountPercent ??
        decimalToString(template?.defaultRules?.minAuctionDiscountPercent) ??
        '5.00'
    ),
    maxAuctionDiscountPercent: toDecimal128(
      payload.rules?.maxAuctionDiscountPercent ??
        decimalToString(template?.defaultRules?.maxAuctionDiscountPercent) ??
        '30.00'
    ),
    auctionTieBreakMode:
      payload.rules?.auctionTieBreakMode ??
      template?.defaultRules?.auctionTieBreakMode ??
      AUCTION_TIEBREAK_MODES.EARLIEST_BID,
    agreementTemplateId: template?._id,
    agreementVersion: template?.version || '1.0.0',
    agreementTextSnapshot:
      payload.rules?.agreementTextSnapshot || template?.agreementSummary || '',
  };

  const scheme = await Scheme.create({
    schemeCode: payload.schemeCode.toUpperCase().trim(),
    hostId,
    title: payload.title,
    description: payload.description || '',
    mode: payload.mode,
    jurisdiction,
    totalValue: toDecimal128(totalValue),
    memberCapacity: payload.memberCapacity,
    totalCycles: payload.totalCycles ?? payload.memberCapacity,
    currentCycle: 1,
    installmentAmount: toDecimal128(installmentAmount),
    commissionPercent: toDecimal128(commissionPercent),
    serviceCharge: toDecimal128(serviceCharge),
    paymentDueDayOfMonth: Number(payload.paymentDueDayOfMonth ?? 10),
    rules: mergedRules,
    complianceStatus: COMPLIANCE_STATUS.APPROVED,
    liveOperationsEnabled: true,
    status: SCHEME_STATUS.ACTIVE,
    startDate: payload.startDate ? new Date(payload.startDate) : undefined,
  });

  return scheme;
}

export async function updateHostScheme(hostId, schemeId, payload) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  const jurisdiction = (payload.jurisdiction ?? scheme.jurisdiction).toUpperCase().trim();
  const mode = payload.mode ?? scheme.mode;

  const rule = await JurisdictionRule.findOne({ jurisdictionCode: jurisdiction, isActive: true });
  if (!rule) {
    throw new AppError(
      `Jurisdiction ${jurisdiction} is not configured or active`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (!rule.permittedModes.includes(mode)) {
    throw new AppError(
      `Scheme mode ${mode} is not legally permitted in ${jurisdiction}`,
      403,
      ERROR_CODES.COMPLIANCE_GATE_BLOCKED
    );
  }

  const commissionPercent =
    payload.commissionPercent !== undefined
      ? Number(payload.commissionPercent)
      : Number(decimalToString(scheme.commissionPercent) || 0);
  const maxCommission = Number(decimalToString(rule.maxCommissionPercent) || 5);
  if (commissionPercent > maxCommission) {
    throw new AppError(
      `Commission ${commissionPercent}% exceeds jurisdiction cap of ${maxCommission}%`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const oldMemberCapacity = scheme.memberCapacity;
  const newMemberCapacity =
    payload.memberCapacity !== undefined ? Number(payload.memberCapacity) : oldMemberCapacity;

  const activeMembersCount = await Member.countDocuments({
    schemeId: scheme._id,
    status: MEMBER_STATUS.ACTIVE,
  });
  if (newMemberCapacity < activeMembersCount) {
    throw new AppError(
      `Cannot reduce member capacity (${newMemberCapacity}) below enrolled members (${activeMembersCount})`,
      409,
      ERROR_CODES.CONFLICT
    );
  }

  const summary = await getHostSubscriptionSummary(hostId);
  if (summary.hasPlan) {
    const { maxActiveSchemes, maxMembersPerScheme, activeSchemesCount } = summary.usage;
    if (
      payload.status === SCHEME_STATUS.ACTIVE &&
      scheme.status !== SCHEME_STATUS.ACTIVE &&
      maxActiveSchemes !== -1 &&
      activeSchemesCount >= maxActiveSchemes
    ) {
      throw new AppError(
        `Your ${summary.plan.name} plan allows up to ${maxActiveSchemes} active scheme(s). Upgrade your Premium Plan to activate more.`,
        403,
        ERROR_CODES.PLAN_LIMIT_REACHED
      );
    }
    if (maxMembersPerScheme !== -1 && newMemberCapacity > maxMembersPerScheme) {
      throw new AppError(
        `Member capacity (${newMemberCapacity}) exceeds your ${summary.plan.name} plan limit of ${maxMembersPerScheme} members per scheme.`,
        403,
        ERROR_CODES.PLAN_LIMIT_REACHED
      );
    }
  }

  const existingTotalValue = Number(decimalToString(scheme.totalValue) || 0);
  const newTotalValue =
    payload.totalValue !== undefined ? Number(payload.totalValue) : existingTotalValue;
  const modeChanged = payload.mode !== undefined && payload.mode !== scheme.mode;
  const totalValueChanged =
    payload.totalValue !== undefined && newTotalValue !== existingTotalValue;

  if (modeChanged || totalValueChanged) {
    const [hasDraw, hasAuction, hasPaidInstallment] = await Promise.all([
      DrawSession.exists({ schemeId: scheme._id }),
      Auction.exists({ schemeId: scheme._id }),
      totalValueChanged
        ? Installment.exists({
            schemeId: scheme._id,
            paymentStatus: { $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIAL] },
          })
        : Promise.resolve(null),
    ]);
    if (totalValueChanged && (hasDraw || hasAuction || hasPaidInstallment)) {
      throw new AppError(
        'Cannot change total pool value after installments, auctions, or lucky draws have been recorded',
        409,
        ERROR_CODES.CONFLICT
      );
    }
    if (modeChanged && (hasDraw || hasAuction)) {
      throw new AppError(
        'Cannot change scheme mode after an auction or lucky draw has been recorded',
        409,
        ERROR_CODES.CONFLICT
      );
    }
  }

  let newTotalCycles =
    payload.totalCycles !== undefined ? Number(payload.totalCycles) : scheme.totalCycles;
  if (
    payload.totalCycles === undefined &&
    payload.memberCapacity !== undefined &&
    scheme.totalCycles === oldMemberCapacity
  ) {
    newTotalCycles = Math.max(scheme.currentCycle, newMemberCapacity);
  }
  if (newTotalCycles < scheme.currentCycle) {
    throw new AppError(
      `Total cycles (${newTotalCycles}) cannot be less than current cycle (${scheme.currentCycle})`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  let newInstallmentAmount = Number(decimalToString(scheme.installmentAmount) || 0);
  if (payload.installmentAmount !== undefined) {
    newInstallmentAmount = Number(payload.installmentAmount);
  } else if (payload.totalValue !== undefined || payload.memberCapacity !== undefined) {
    newInstallmentAmount = newTotalValue / newMemberCapacity;
  }

  if (payload.title !== undefined) scheme.title = payload.title;
  if (payload.description !== undefined) scheme.description = payload.description;
  scheme.mode = mode;
  scheme.jurisdiction = jurisdiction;
  scheme.totalValue = toDecimal128(newTotalValue);
  scheme.memberCapacity = newMemberCapacity;
  scheme.totalCycles = newTotalCycles;
  scheme.installmentAmount = toDecimal128(newInstallmentAmount);
  scheme.commissionPercent = toDecimal128(commissionPercent);
  if (payload.serviceCharge !== undefined) {
    scheme.serviceCharge = toDecimal128(Number(payload.serviceCharge));
  }
  if (payload.paymentDueDayOfMonth !== undefined) {
    scheme.paymentDueDayOfMonth = Number(payload.paymentDueDayOfMonth);
  }
  if (payload.status !== undefined) {
    scheme.status = payload.status;
  }

  if (payload.rules) {
    const rules = scheme.rules || {};
    if (payload.rules.allowDuplicateWinners !== undefined) {
      rules.allowDuplicateWinners = payload.rules.allowDuplicateWinners;
    }
    if (payload.rules.minPaidInstallmentsForEligibility !== undefined) {
      rules.minPaidInstallmentsForEligibility = payload.rules.minPaidInstallmentsForEligibility;
    }
    if (payload.rules.requireZeroArrears !== undefined) {
      rules.requireZeroArrears = payload.rules.requireZeroArrears;
    }
    if (payload.rules.graceCycles !== undefined) {
      rules.graceCycles = payload.rules.graceCycles;
    }
    if (payload.rules.prizeCalculationFormula !== undefined) {
      rules.prizeCalculationFormula = payload.rules.prizeCalculationFormula;
    }
    if (payload.rules.minAuctionDiscountPercent !== undefined) {
      rules.minAuctionDiscountPercent = toDecimal128(payload.rules.minAuctionDiscountPercent);
    }
    if (payload.rules.maxAuctionDiscountPercent !== undefined) {
      rules.maxAuctionDiscountPercent = toDecimal128(payload.rules.maxAuctionDiscountPercent);
    }
    if (payload.rules.auctionTieBreakMode !== undefined) {
      rules.auctionTieBreakMode = payload.rules.auctionTieBreakMode;
    }
    if (payload.rules.agreementTextSnapshot !== undefined) {
      rules.agreementTextSnapshot = payload.rules.agreementTextSnapshot;
    }
    scheme.rules = rules;
  }

  scheme.liveOperationsEnabled =
    scheme.complianceStatus === COMPLIANCE_STATUS.APPROVED &&
    scheme.status === SCHEME_STATUS.ACTIVE;

  await scheme.save();
  return scheme;
}

export async function submitSchemeForCompliance(hostId, schemeId) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  if (scheme.complianceStatus === COMPLIANCE_STATUS.APPROVED) {
    return scheme;
  }
  scheme.complianceStatus = COMPLIANCE_STATUS.PENDING_REVIEW;
  await scheme.save();
  return scheme;
}

export async function listSchemeMembers(hostId, schemeId) {
  await getOwnedScheme(schemeId, hostId);
  return Member.find({ schemeId, hostId }).sort({ memberNumber: 1 });
}

export async function addSchemeMember(hostId, schemeId, payload) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  const currentCount = await Member.countDocuments({ schemeId, status: MEMBER_STATUS.ACTIVE });
  await assertCanEnrollMember(hostId, currentCount);
  if (currentCount >= scheme.memberCapacity) {
    throw new AppError(
      `Scheme capacity (${scheme.memberCapacity}) has been reached`,
      409,
      ERROR_CODES.CONFLICT
    );
  }

  return Member.create({
    schemeId,
    hostId,
    memberNumber: payload.memberNumber.toUpperCase().trim(),
    fullName: payload.fullName,
    phone: payload.phone,
    kycReference: payload.kycReference || '',
  });
}

export async function listSchemeInstallments(hostId, schemeId, cycleNumber = null) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  const cycle = cycleNumber ? Number(cycleNumber) : scheme.currentCycle;

  const [members, installments] = await Promise.all([
    Member.find({ schemeId, hostId }).sort({ memberNumber: 1 }).lean(),
    Installment.find({ schemeId, cycleNumber: cycle }).lean(),
  ]);

  const byMemberId = new Map(installments.map((inst) => [inst.memberId.toString(), inst]));
  const installmentAmount = decimalToString(scheme.installmentAmount);
  const defaultDueDate = computeMonthlyDueDate(scheme, cycle);

  return {
    cycleNumber: cycle,
    paymentDueDayOfMonth: scheme.paymentDueDayOfMonth || 10,
    dueDate: defaultDueDate,
    installmentAmount,
    records: members.map((m) => {
      const inst = byMemberId.get(m._id.toString());
      return {
        memberId: m._id,
        memberNumber: m.memberNumber,
        fullName: m.fullName,
        memberStatus: m.status,
        paymentStatus: inst?.paymentStatus || PAYMENT_STATUS.UNPAID,
        amountDue: inst ? decimalToString(inst.amountDue) : installmentAmount,
        amountPaid: inst ? decimalToString(inst.amountPaid) : '0.00',
        dueDate: inst?.dueDate || defaultDueDate,
        paidAt: inst?.paidAt || null,
        receiptReference: inst?.receiptReference || '',
      };
    }),
  };
}

export async function recordInstallmentPayment(hostId, schemeId, payload) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  const member = await Member.findOne({ _id: payload.memberId, schemeId, hostId });
  if (!member) {
    throw new AppError('Member not found in this scheme', 404, ERROR_CODES.NOT_FOUND);
  }

  const amountDue = Number(decimalToString(scheme.installmentAmount));
  const amountPaid = Number(payload.amountPaid);
  const paymentStatus =
    amountPaid >= amountDue
      ? PAYMENT_STATUS.PAID
      : amountPaid > 0
      ? PAYMENT_STATUS.PARTIAL
      : PAYMENT_STATUS.UNPAID;

  return Installment.findOneAndUpdate(
    {
      schemeId,
      memberId: member._id,
      cycleNumber: payload.cycleNumber,
    },
    {
      $set: {
        dueDate: payload.dueDate
          ? new Date(payload.dueDate)
          : computeMonthlyDueDate(scheme, payload.cycleNumber),
        amountDue: toDecimal128(amountDue),
        amountPaid: toDecimal128(amountPaid),
        paymentStatus,
        paidAt: paymentStatus === PAYMENT_STATUS.PAID ? new Date() : undefined,
        receiptReference: payload.receiptReference || '',
        recordedBy: hostId,
      },
    },
    { new: true, upsert: true, runValidators: true }
  );
}

export async function listSchemeAuctions(hostId, schemeId) {
  await getOwnedScheme(schemeId, hostId);
  return Auction.find({ schemeId, hostId }).sort({ cycleNumber: -1 });
}

export async function openCycleAuction(hostId, schemeId, cycleNumber) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  assertLiveComplianceGate(scheme);

  if (![SCHEME_MODES.AUCTION, SCHEME_MODES.HYBRID].includes(scheme.mode)) {
    throw new AppError(
      'Auctions are only available for AUCTION or HYBRID schemes',
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  return Auction.create({
    schemeId,
    hostId,
    cycleNumber,
    status: AUCTION_STATUS.OPEN,
    bids: [],
  });
}

export async function submitAuctionBid(hostId, schemeId, auctionId, { memberId, bidDiscountPercent }) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  assertLiveComplianceGate(scheme);

  const auction = await Auction.findOne({ _id: auctionId, schemeId, hostId });
  if (!auction || auction.status !== AUCTION_STATUS.OPEN) {
    throw new AppError('Open auction not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const member = await Member.findOne({
    _id: memberId,
    schemeId,
    hostId,
    status: MEMBER_STATUS.ACTIVE,
  });
  if (!member) {
    throw new AppError('Active member not found in scheme', 404, ERROR_CODES.NOT_FOUND);
  }

  if (!scheme.rules?.allowDuplicateWinners && member.hasWon) {
    throw new AppError('Member has already won in a previous cycle', 409, ERROR_CODES.CONFLICT);
  }

  const minPct = Number(decimalToString(scheme.rules?.minAuctionDiscountPercent) || 0);
  const maxPct = Number(decimalToString(scheme.rules?.maxAuctionDiscountPercent) || 100);
  const pct = Number(bidDiscountPercent);
  if (pct < minPct || pct > maxPct) {
    throw new AppError(
      `Bid discount ${pct}% must be between ${minPct}% and ${maxPct}%`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const totalValue = Number(decimalToString(scheme.totalValue));
  const discountAmount = (totalValue * pct) / 100;

  auction.bids.push({
    memberId: member._id,
    memberNumber: member.memberNumber,
    bidDiscountAmount: toDecimal128(discountAmount),
    bidDiscountPercent: toDecimal128(pct),
    submittedAt: new Date(),
  });

  await auction.save();
  return auction;
}

export async function finalizeAuction(hostId, schemeId, auctionId) {
  const scheme = await getOwnedScheme(schemeId, hostId);
  assertLiveComplianceGate(scheme);

  const auction = await Auction.findOne({ _id: auctionId, schemeId, hostId });
  if (!auction || auction.status !== AUCTION_STATUS.OPEN) {
    throw new AppError('Open auction not found', 404, ERROR_CODES.NOT_FOUND);
  }
  if (auction.bids.length === 0) {
    throw new AppError('Cannot finalize auction without any bids', 400, ERROR_CODES.VALIDATION_ERROR);
  }

  // Highest discount bid wins (earliest bid breaks ties)
  const sorted = [...auction.bids].sort((a, b) => {
    const diff =
      Number(decimalToString(b.bidDiscountPercent)) -
      Number(decimalToString(a.bidDiscountPercent));
    if (diff !== 0) return diff;
    return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
  });

  const winningBid = sorted[0];
  const winnerMember = await Member.findById(winningBid.memberId);

  const totalValue = Number(decimalToString(scheme.totalValue));
  const commissionPct = Number(decimalToString(scheme.commissionPercent) || 0);
  const serviceCharge = Number(decimalToString(scheme.serviceCharge) || 0);
  const hostCommission = (totalValue * commissionPct) / 100;
  const discountAmount = Number(decimalToString(winningBid.bidDiscountAmount));
  const prizeAmount = Math.max(0, totalValue - discountAmount - hostCommission - serviceCharge);
  const dividendPool = Math.max(0, discountAmount);
  const dividendPerMember = dividendPool / Math.max(1, scheme.memberCapacity);

  auction.winner = {
    memberId: winnerMember._id,
    memberNumber: winnerMember.memberNumber,
    fullName: winnerMember.fullName,
    winningDiscountAmount: toDecimal128(discountAmount),
    prizeAmount: toDecimal128(prizeAmount),
    hostCommissionAmount: toDecimal128(hostCommission),
    dividendPerMember: toDecimal128(dividendPerMember),
  };
  auction.status = AUCTION_STATUS.FINALIZED;
  auction.finalizedAt = new Date();
  await auction.save();

  winnerMember.hasWon = true;
  winnerMember.wonCycle = auction.cycleNumber;
  winnerMember.wonSource = 'AUCTION';
  await winnerMember.save();

  return auction;
}

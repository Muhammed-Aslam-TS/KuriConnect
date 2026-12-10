import crypto from 'node:crypto';
import {
  CANCELLATION_STATUS,
  COMPLIANCE_STATUS,
  DRAW_AUDIT_EVENTS,
  DRAW_STATUS,
  ERROR_CODES,
  MEMBER_STATUS,
  PAYMENT_STATUS,
  PRIZE_FORMULAS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
} from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  Auction,
  DrawAuditLog,
  DrawCancellationRequest,
  DrawSession,
  Installment,
  Member,
  Scheme,
} from '../models/index.js';
import { sha256Hex } from '../utils/crypto.js';
import { decimalToString, toDecimal128 } from '../utils/decimal.js';
import { assertLuckyDrawFeatureAllowed } from './planService.js';

function computeVerificationHash({
  drawSessionId,
  schemeId,
  cycleNumber,
  participantSnapshot,
  winnerMemberId,
  serverSeedRevealed,
  finalizedAtIso,
}) {
  const orderedIds = [...participantSnapshot]
    .sort((a, b) => a.wheelIndex - b.wheelIndex)
    .map((p) => `${p.wheelIndex}:${p.memberId.toString()}:${p.memberNumber}`)
    .join('|');

  const canonical = [
    drawSessionId,
    schemeId.toString(),
    String(cycleNumber),
    orderedIds,
    winnerMemberId.toString(),
    serverSeedRevealed,
    finalizedAtIso,
  ].join('::');

  return sha256Hex(canonical);
}

/**
 * Appends a hash-chained immutable entry to draw_audit_logs.
 */
export async function appendDrawAuditLog({
  eventType,
  drawSessionId = null,
  schemeId,
  actorId,
  actorRole,
  req = null,
  payloadSnapshot = {},
}) {
  const latest = await DrawAuditLog.findOne({ schemeId })
    .sort({ createdAt: -1, _id: -1 })
    .select('eventHash')
    .lean();

  const previousLogHash = latest?.eventHash || 'GENESIS';
  const nonce = crypto.randomBytes(16).toString('hex');
  const timestamp = new Date().toISOString();

  const eventHash = sha256Hex(
    JSON.stringify({
      previousLogHash,
      eventType,
      drawSessionId,
      schemeId: schemeId.toString(),
      actorId: actorId.toString(),
      actorRole,
      payloadSnapshot,
      timestamp,
      nonce,
    })
  );

  return DrawAuditLog.create({
    eventType,
    drawSessionId,
    schemeId,
    actorId,
    actorRole,
    ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || null,
    userAgent: req?.headers?.['user-agent'] || null,
    payloadSnapshot,
    previousLogHash,
    eventHash,
  });
}

async function assertDrawComplianceAndOwnership(schemeId, hostUser, req = null) {
  const scheme = await Scheme.findOne({ _id: schemeId, hostId: hostUser._id });
  if (!scheme) {
    throw new AppError('Scheme not found for this host', 404, ERROR_CODES.NOT_FOUND);
  }

  if (![SCHEME_MODES.DRAW, SCHEME_MODES.HYBRID].includes(scheme.mode)) {
    throw new AppError(
      `Lucky Draw is not enabled for ${scheme.mode}-only schemes`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (
    !scheme.liveOperationsEnabled ||
    scheme.complianceStatus !== COMPLIANCE_STATUS.APPROVED ||
    scheme.status !== SCHEME_STATUS.ACTIVE
  ) {
    await appendDrawAuditLog({
      eventType: DRAW_AUDIT_EVENTS.COMPLIANCE_GATE_BLOCKED,
      schemeId: scheme._id,
      actorId: hostUser._id,
      actorRole: hostUser.role,
      req,
      payloadSnapshot: {
        complianceStatus: scheme.complianceStatus,
        liveOperationsEnabled: scheme.liveOperationsEnabled,
        schemeStatus: scheme.status,
      },
    });

    throw new AppError(
      'Live Lucky Draw is blocked until legal & administrative compliance checks are approved',
      403,
      ERROR_CODES.COMPLIANCE_GATE_BLOCKED
    );
  }

  return scheme;
}

/**
 * Evaluates configured eligibility rules dynamically for a given scheme & cycle.
 */
export async function evaluateEligibleMembers(scheme, cycleNumber) {
  const cycle = Number(cycleNumber || scheme.currentCycle);
  if (cycle < 1 || cycle > scheme.totalCycles) {
    throw new AppError(
      `Cycle ${cycle} is outside scheme bounds (1..${scheme.totalCycles})`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const [members, installments] = await Promise.all([
    Member.find({ schemeId: scheme._id }).sort({ memberNumber: 1 }).lean(),
    Installment.find({
      schemeId: scheme._id,
      cycleNumber: { $lte: cycle },
      paymentStatus: PAYMENT_STATUS.PAID,
    }).lean(),
  ]);

  const paidCyclesByMember = new Map();
  for (const inst of installments) {
    const key = inst.memberId.toString();
    if (!paidCyclesByMember.has(key)) paidCyclesByMember.set(key, new Set());
    paidCyclesByMember.get(key).add(inst.cycleNumber);
  }

  const rules = scheme.rules || {};
  const allowDuplicateWinners = Boolean(rules.allowDuplicateWinners);
  const requireZeroArrears = rules.requireZeroArrears !== false;
  const minPaid = Number(rules.minPaidInstallmentsForEligibility ?? 1);
  const graceCycles = Number(rules.graceCycles ?? 0);

  const eligible = [];
  const excluded = [];

  for (const m of members) {
    const paidSet = paidCyclesByMember.get(m._id.toString()) || new Set();
    let exclusionReason = null;

    if (m.status !== MEMBER_STATUS.ACTIVE) {
      exclusionReason = `MEMBER_STATUS_${m.status}`;
    } else if (m.manualDrawExclusion?.excluded) {
      exclusionReason = m.manualDrawExclusion.reason || 'MANUAL_ADMINISTRATIVE_HOLD';
    } else if (!allowDuplicateWinners && m.hasWon) {
      exclusionReason = `ALREADY_WON_CYCLE_${m.wonCycle || 'PREVIOUS'}`;
    } else if (paidSet.size < Math.min(minPaid, cycle)) {
      exclusionReason = `INSUFFICIENT_PAID_INSTALLMENTS (${paidSet.size}/${Math.min(minPaid, cycle)})`;
    } else if (requireZeroArrears) {
      const requiredThrough = Math.max(0, cycle - graceCycles);
      for (let c = 1; c <= requiredThrough; c += 1) {
        if (!paidSet.has(c)) {
          exclusionReason = `ARREARS_AT_CYCLE_${c}`;
          break;
        }
      }
    }

    if (exclusionReason) {
      excluded.push({
        memberId: m._id,
        memberNumber: m.memberNumber,
        fullName: m.fullName,
        exclusionReason,
      });
    } else {
      eligible.push({
        memberId: m._id,
        memberNumber: m.memberNumber,
        fullName: m.fullName,
        eligibilityReason: 'ELIGIBLE',
        wheelIndex: eligible.length,
      });
    }
  }

  return { cycleNumber: cycle, eligible, excluded };
}

function calculateDrawPrizeAmount(scheme) {
  const totalValue = Number(decimalToString(scheme.totalValue) || 0);
  const commissionPct = Number(decimalToString(scheme.commissionPercent) || 0);
  const serviceCharge = Number(decimalToString(scheme.serviceCharge) || 0);
  const formula = scheme.rules?.prizeCalculationFormula || PRIZE_FORMULAS.FIXED_POOL;

  const hostCommission = (totalValue * commissionPct) / 100;
  if (formula === PRIZE_FORMULAS.FIXED_POOL || formula === PRIZE_FORMULAS.FIXED_DEDUCTION_DIVIDEND) {
    return Math.max(0, totalValue - hostCommission - serviceCharge);
  }
  return Math.max(0, totalValue - hostCommission - serviceCharge);
}

export async function getEligibleMembersForDraw(hostUser, schemeId, cycleParam, req = null) {
  const scheme = await assertDrawComplianceAndOwnership(schemeId, hostUser, req);
  const cycleNumber = Number(cycleParam || scheme.currentCycle);

  const existingActiveDraw = await DrawSession.findOne({
    schemeId: scheme._id,
    cycleNumber,
    status: { $in: [DRAW_STATUS.INITIALIZED, DRAW_STATUS.FINALIZED] },
  });

  const evaluation = await evaluateEligibleMembers(scheme, cycleNumber);

  return {
    scheme: {
      _id: scheme._id,
      schemeCode: scheme.schemeCode,
      title: scheme.title,
      mode: scheme.mode,
      currentCycle: scheme.currentCycle,
      totalCycles: scheme.totalCycles,
    },
    cycleNumber: evaluation.cycleNumber,
    alreadyFinalizedDraw: existingActiveDraw || null,
    eligibleMembers: evaluation.eligible,
    excludedMembers: evaluation.excluded,
  };
}

/**
 * Executes a secure, server-side CSPRNG Lucky Draw with cycle-level anti-respin locking.
 */
export async function executeServerSideDraw(
  hostUser,
  schemeId,
  { cycleNumber: rawCycle, idempotencyKey },
  req = null
) {
  await assertLuckyDrawFeatureAllowed(hostUser._id);
  const scheme = await assertDrawComplianceAndOwnership(schemeId, hostUser, req);
  const cycleNumber = Number(rawCycle || scheme.currentCycle);

  // Idempotent replay check for safe network retries
  const sameIdempotency = await DrawSession.findOne({
    schemeId: scheme._id,
    idempotencyKey,
  });
  if (sameIdempotency) {
    return { drawSession: sameIdempotency, idempotentReplay: true };
  }

  // Anti-respin lock check BEFORE running CSPRNG
  const existingForCycle = await DrawSession.findOne({
    schemeId: scheme._id,
    cycleNumber,
    status: { $in: [DRAW_STATUS.INITIALIZED, DRAW_STATUS.FINALIZED] },
  });
  if (existingForCycle) {
    await appendDrawAuditLog({
      eventType: DRAW_AUDIT_EVENTS.UNAUTHORIZED_RESPIN_ATTEMPT,
      drawSessionId: existingForCycle.drawSessionId,
      schemeId: scheme._id,
      actorId: hostUser._id,
      actorRole: hostUser.role,
      req,
      payloadSnapshot: { cycleNumber, attemptedIdempotencyKey: idempotencyKey },
    });

    throw new AppError(
      `Cycle #${cycleNumber} already has a finalized Lucky Draw (${existingForCycle.drawSessionId}). Re-spinning is prohibited.`,
      409,
      ERROR_CODES.CONFLICT,
      { existingDrawSession: existingForCycle.toJSON() }
    );
  }

  const evaluation = await evaluateEligibleMembers(scheme, cycleNumber);
  if (evaluation.eligible.length === 0) {
    throw new AppError(
      `No eligible members qualify for Cycle #${cycleNumber} Lucky Draw`,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      { excludedMembers: evaluation.excluded }
    );
  }

  // Server-side CSPRNG selection (client animation ONLY visualizes this result)
  const initializedAt = new Date();
  const serverSeedRevealed = crypto.randomBytes(32).toString('hex');
  const serverSeedHash = sha256Hex(serverSeedRevealed);
  const winningIndex = crypto.randomInt(0, evaluation.eligible.length);
  const selectedParticipant = evaluation.eligible[winningIndex];
  const prizeAmount = calculateDrawPrizeAmount(scheme);

  const datePart = initializedAt.toISOString().slice(0, 10).replaceAll('-', '');
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const drawSessionId = `DRW-${datePart}-${randomSuffix}`;
  const finalizedAt = new Date();
  const finalizedAtIso = finalizedAt.toISOString();

  const verificationHash = computeVerificationHash({
    drawSessionId,
    schemeId: scheme._id,
    cycleNumber,
    participantSnapshot: evaluation.eligible,
    winnerMemberId: selectedParticipant.memberId,
    serverSeedRevealed,
    finalizedAtIso,
  });

  await appendDrawAuditLog({
    eventType: DRAW_AUDIT_EVENTS.DRAW_INITIALIZED,
    drawSessionId,
    schemeId: scheme._id,
    actorId: hostUser._id,
    actorRole: hostUser.role,
    req,
    payloadSnapshot: {
      cycleNumber,
      eligibleCount: evaluation.eligible.length,
      excludedCount: evaluation.excluded.length,
      serverSeedHash,
    },
  });

  let drawSession;
  try {
    drawSession = await DrawSession.create({
      drawSessionId,
      schemeId: scheme._id,
      hostId: hostUser._id,
      cycleNumber,
      idempotencyKey,
      status: DRAW_STATUS.FINALIZED,
      participantSnapshot: evaluation.eligible,
      excludedSnapshot: evaluation.excluded,
      serverSeedHash,
      serverSeedRevealed,
      winner: {
        memberId: selectedParticipant.memberId,
        memberNumber: selectedParticipant.memberNumber,
        fullName: selectedParticipant.fullName,
        wheelIndex: selectedParticipant.wheelIndex,
        prizeAmount: toDecimal128(prizeAmount),
      },
      verificationHash,
      initializedAt,
      finalizedAt,
      isImmutable: true,
    });
  } catch (err) {
    if (err?.code === 11000) {
      await appendDrawAuditLog({
        eventType: DRAW_AUDIT_EVENTS.UNAUTHORIZED_RESPIN_ATTEMPT,
        schemeId: scheme._id,
        actorId: hostUser._id,
        actorRole: hostUser.role,
        req,
        payloadSnapshot: { cycleNumber, raceConditionBlocked: true },
      });
      throw new AppError(
        `Concurrent draw prevented: Cycle #${cycleNumber} already has an active or finalized draw`,
        409,
        ERROR_CODES.CONFLICT
      );
    }
    throw err;
  }

  // Mark winner in members collection and advance cycle pointer if applicable
  await Member.updateOne(
    { _id: selectedParticipant.memberId },
    {
      $set: {
        hasWon: true,
        wonCycle: cycleNumber,
        wonSessionId: drawSessionId,
        wonSource: 'DRAW',
      },
    }
  );

  if (cycleNumber === scheme.currentCycle && scheme.currentCycle < scheme.totalCycles) {
    scheme.currentCycle += 1;
    await scheme.save();
  }

  await appendDrawAuditLog({
    eventType: DRAW_AUDIT_EVENTS.DRAW_FINALIZED,
    drawSessionId,
    schemeId: scheme._id,
    actorId: hostUser._id,
    actorRole: hostUser.role,
    req,
    payloadSnapshot: {
      cycleNumber,
      winnerMemberNumber: selectedParticipant.memberNumber,
      winnerWheelIndex: selectedParticipant.wheelIndex,
      prizeAmount: prizeAmount.toFixed(2),
      verificationHash,
    },
  });

  return { drawSession, idempotentReplay: false };
}

export async function listHostDrawHistory(hostUser, schemeId) {
  const scheme = await Scheme.findOne({ _id: schemeId, hostId: hostUser._id });
  if (!scheme) {
    throw new AppError('Scheme not found for this host', 404, ERROR_CODES.NOT_FOUND);
  }
  return DrawSession.find({ schemeId: scheme._id }).sort({ cycleNumber: -1, finalizedAt: -1 });
}

export async function getDrawSessionDetail(actorUser, drawSessionId) {
  const session = await DrawSession.findOne({ drawSessionId }).populate(
    'schemeId',
    'schemeCode title mode jurisdiction totalValue installmentAmount commissionPercent'
  );
  if (!session) {
    throw new AppError('Draw session not found', 404, ERROR_CODES.NOT_FOUND);
  }
  if (
    actorUser.role !== ROLES.SUPER_ADMIN &&
    session.hostId.toString() !== actorUser._id.toString()
  ) {
    throw new AppError('Access denied for this draw session', 403, ERROR_CODES.FORBIDDEN);
  }
  return session;
}

/**
 * Cryptographically verifies a DrawSession's commitment, verificationHash, and audit log chain.
 */
export async function verifyDrawIntegrity(actorUser, drawSessionId, req = null) {
  const session = await getDrawSessionDetail(actorUser, drawSessionId);

  const computedSeedHash = sha256Hex(session.serverSeedRevealed);
  const computedVerificationHash = computeVerificationHash({
    drawSessionId: session.drawSessionId,
    schemeId: session.schemeId._id || session.schemeId,
    cycleNumber: session.cycleNumber,
    participantSnapshot: session.participantSnapshot,
    winnerMemberId: session.winner.memberId,
    serverSeedRevealed: session.serverSeedRevealed,
    finalizedAtIso: new Date(session.finalizedAt).toISOString(),
  });

  const seedMatches = computedSeedHash === session.serverSeedHash;
  const hashMatches = computedVerificationHash === session.verificationHash;

  const auditLogs = await DrawAuditLog.find({
    schemeId: session.schemeId._id || session.schemeId,
  })
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  let chainValid = true;
  for (let i = 0; i < auditLogs.length; i += 1) {
    const expectedPrev = i === 0 ? 'GENESIS' : auditLogs[i - 1].eventHash;
    if (auditLogs[i].previousLogHash !== expectedPrev) {
      chainValid = false;
      break;
    }
  }

  const verified = seedMatches && hashMatches && chainValid;

  await appendDrawAuditLog({
    eventType: DRAW_AUDIT_EVENTS.RESULT_VERIFIED,
    drawSessionId: session.drawSessionId,
    schemeId: session.schemeId._id || session.schemeId,
    actorId: actorUser._id,
    actorRole: actorUser.role,
    req,
    payloadSnapshot: { verified, seedMatches, hashMatches, chainValid },
  });

  return {
    verified,
    checks: { seedMatches, hashMatches, auditChainValid: chainValid },
    storedVerificationHash: session.verificationHash,
    computedVerificationHash,
    drawSession: session,
  };
}

export async function requestDrawCancellation(
  hostUser,
  drawSessionId,
  { reasonCode, reasonDetails, evidenceUrls = [] },
  req = null
) {
  const session = await DrawSession.findOne({ drawSessionId });
  if (!session) {
    throw new AppError('Draw session not found', 404, ERROR_CODES.NOT_FOUND);
  }
  if (session.hostId.toString() !== hostUser._id.toString()) {
    throw new AppError('Only the owning host can cancel a draw', 403, ERROR_CODES.FORBIDDEN);
  }
  if (session.status !== DRAW_STATUS.FINALIZED) {
    throw new AppError(
      `Cannot cancel a draw with status ${session.status}`,
      400,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const now = new Date();
  const cancellation = await DrawCancellationRequest.create({
    drawSessionId: session.drawSessionId,
    schemeId: session.schemeId,
    requestedBy: hostUser._id,
    reasonCode,
    reasonDetails,
    evidenceUrls,
    status: CANCELLATION_STATUS.APPROVED,
    reviewedBy: hostUser._id,
    reviewNotes: 'Audited self-service host cancellation',
    reviewedAt: now,
  });

  await DrawSession.updateOne(
    { _id: session._id },
    {
      $set: {
        status: DRAW_STATUS.CANCELLED,
        cancellationRequestId: cancellation._id,
        cancelledAt: now,
        cancelledBy: hostUser._id,
      },
    },
    { allowCancellationTransition: true }
  );

  // Revert member's hasWon ONLY if they don't have another finalized draw/auction win
  const winnerId = session.winner.memberId;
  const [otherDrawWin, otherAuctionWin] = await Promise.all([
    DrawSession.findOne({
      schemeId: session.schemeId,
      'winner.memberId': winnerId,
      status: DRAW_STATUS.FINALIZED,
      _id: { $ne: session._id },
    }),
    Auction.findOne({
      schemeId: session.schemeId,
      'winner.memberId': winnerId,
      status: 'FINALIZED',
    }),
  ]);

  if (!otherDrawWin && !otherAuctionWin) {
    await Member.updateOne(
      { _id: winnerId },
      {
        $set: {
          hasWon: false,
          wonCycle: null,
          wonSessionId: null,
          wonSource: null,
        },
      }
    );
  }

  await appendDrawAuditLog({
    eventType: DRAW_AUDIT_EVENTS.CANCELLATION_REQUESTED,
    drawSessionId: session.drawSessionId,
    schemeId: session.schemeId,
    actorId: hostUser._id,
    actorRole: hostUser.role,
    req,
    payloadSnapshot: { requestId: cancellation._id.toString(), reasonCode, reasonDetails },
  });

  await appendDrawAuditLog({
    eventType: DRAW_AUDIT_EVENTS.CANCELLATION_APPROVED,
    drawSessionId: session.drawSessionId,
    schemeId: session.schemeId,
    actorId: hostUser._id,
    actorRole: hostUser.role,
    req,
    payloadSnapshot: {
      requestId: cancellation._id.toString(),
      originalWinnerPreserved: session.winner.memberNumber,
    },
  });

  await appendDrawAuditLog({
    eventType: DRAW_AUDIT_EVENTS.CORRECTION_ISSUED,
    drawSessionId: session.drawSessionId,
    schemeId: session.schemeId,
    actorId: hostUser._id,
    actorRole: hostUser.role,
    req,
    payloadSnapshot: {
      cycleNumber: session.cycleNumber,
      message: 'Cycle reopened for corrective Lucky Draw execution',
    },
  });

  const updatedSession = await DrawSession.findById(session._id);
  return { cancellationRequest: cancellation, drawSession: updatedSession };
}

/**
 * Super Admin resolution of a draw cancellation request (with full audit preservation).
 */
export async function resolveDrawCancellation(
  adminUser,
  requestId,
  { decision, reviewNotes = '' },
  req = null
) {
  const cancelReq = await DrawCancellationRequest.findById(requestId);
  if (!cancelReq) {
    throw new AppError('Cancellation request not found', 404, ERROR_CODES.NOT_FOUND);
  }
  if (cancelReq.status !== CANCELLATION_STATUS.PENDING_SUPER_ADMIN) {
    throw new AppError(
      `Cancellation request is already ${cancelReq.status}`,
      409,
      ERROR_CODES.CONFLICT
    );
  }

  const session = await DrawSession.findOne({ drawSessionId: cancelReq.drawSessionId });
  if (!session) {
    throw new AppError('Referenced draw session not found', 404, ERROR_CODES.NOT_FOUND);
  }

  cancelReq.status = decision;
  cancelReq.reviewedBy = adminUser._id;
  cancelReq.reviewNotes = reviewNotes;
  cancelReq.reviewedAt = new Date();
  await cancelReq.save();

  if (decision === CANCELLATION_STATUS.APPROVED) {
    await DrawSession.updateOne(
      { _id: session._id },
      {
        $set: {
          status: DRAW_STATUS.CANCELLED,
          cancellationRequestId: cancelReq._id,
          cancelledAt: new Date(),
          cancelledBy: adminUser._id,
        },
      },
      { allowCancellationTransition: true }
    );

    // Revert member's hasWon ONLY if they don't have another finalized draw/auction win
    const winnerId = session.winner.memberId;
    const [otherDrawWin, otherAuctionWin] = await Promise.all([
      DrawSession.findOne({
        schemeId: session.schemeId,
        'winner.memberId': winnerId,
        status: DRAW_STATUS.FINALIZED,
        _id: { $ne: session._id },
      }),
      Auction.findOne({
        schemeId: session.schemeId,
        'winner.memberId': winnerId,
        status: 'FINALIZED',
      }),
    ]);

    if (!otherDrawWin && !otherAuctionWin) {
      await Member.updateOne(
        { _id: winnerId },
        {
          $set: {
            hasWon: false,
            wonCycle: null,
            wonSessionId: null,
            wonSource: null,
          },
        }
      );
    }

    await appendDrawAuditLog({
      eventType: DRAW_AUDIT_EVENTS.CANCELLATION_APPROVED,
      drawSessionId: session.drawSessionId,
      schemeId: session.schemeId,
      actorId: adminUser._id,
      actorRole: adminUser.role,
      req,
      payloadSnapshot: {
        requestId: cancelReq._id.toString(),
        reviewNotes,
        originalWinnerPreserved: session.winner.memberNumber,
      },
    });

    await appendDrawAuditLog({
      eventType: DRAW_AUDIT_EVENTS.CORRECTION_ISSUED,
      drawSessionId: session.drawSessionId,
      schemeId: session.schemeId,
      actorId: adminUser._id,
      actorRole: adminUser.role,
      req,
      payloadSnapshot: {
        cycleNumber: session.cycleNumber,
        message: 'Cycle reopened for corrective Lucky Draw execution',
      },
    });
  } else {
    await appendDrawAuditLog({
      eventType: DRAW_AUDIT_EVENTS.CANCELLATION_REJECTED,
      drawSessionId: session.drawSessionId,
      schemeId: session.schemeId,
      actorId: adminUser._id,
      actorRole: adminUser.role,
      req,
      payloadSnapshot: { requestId: cancelReq._id.toString(), reviewNotes },
    });
  }

  const updatedSession = await DrawSession.findById(session._id);
  return { cancellationRequest: cancelReq, drawSession: updatedSession };
}

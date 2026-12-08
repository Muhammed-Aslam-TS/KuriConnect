import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_phase2_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const {
  ComplianceCheck,
  DrawAuditLog,
  DrawCancellationRequest,
  DrawSession,
  Installment,
  JurisdictionRule,
  Member,
  Scheme,
  SchemeTemplate,
  User,
  ensureAllIndexes,
} = await import('../src/models/index.js');
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const {
  CANCELLATION_REASON_CODES,
  COMPLIANCE_DECISIONS,
  COMPLIANCE_STATUS,
  DRAW_AUDIT_EVENTS,
  DRAW_STATUS,
  KYC_STATUS,
  PAYMENT_STATUS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
  USER_STATUS,
} = await import('../src/config/constants.js');
const { toDecimal128 } = await import('../src/utils/decimal.js');
const { sha256Hex } = await import('../src/utils/crypto.js');

describe('Phase 2: MongoDB Database Design & Schema Invariants', () => {
  let adminUser;
  let hostUser;
  let scheme;
  let member1;
  let member2;

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();

    const passwordHash = await bcrypt.hash('TestPass!2026', 10);
    adminUser = await User.create({
      email: 'db.admin@kuriconnect.local',
      phone: '+919111111111',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'DB Admin',
      status: USER_STATUS.ACTIVE,
    });

    hostUser = await User.create({
      email: 'db.host@kuriconnect.local',
      phone: '+919222222222',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'DB Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Emerald Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('seeds JurisdictionRule and SchemeTemplate idempotently with Decimal128 formatting', async () => {
    await seedReferenceData();
    await seedReferenceData();

    const rules = await JurisdictionRule.find({});
    const templates = await SchemeTemplate.find({});
    assert.equal(rules.length, 3);
    assert.equal(templates.length, 2);

    const klRule = rules.find((r) => r.jurisdictionCode === 'IN-KL');
    assert.equal(klRule.toJSON().maxCommissionPercent, '5.00');
  });

  it('blocks liveOperationsEnabled=true unless complianceStatus is APPROVED and status is ACTIVE', async () => {
    await assert.rejects(
      () =>
        Scheme.create({
          schemeCode: 'KC-GATE-FAIL-01',
          hostId: hostUser._id,
          title: 'Unapproved Live Scheme',
          mode: SCHEME_MODES.DRAW,
          jurisdiction: 'IN-KL',
          totalValue: toDecimal128('100000.00'),
          memberCapacity: 10,
          totalCycles: 10,
          installmentAmount: toDecimal128('10000.00'),
          commissionPercent: toDecimal128('5.00'),
          complianceStatus: COMPLIANCE_STATUS.DRAFT,
          status: SCHEME_STATUS.DRAFT,
          liveOperationsEnabled: true,
        }),
      /COMPLIANCE_GATE_BLOCKED/
    );
  });

  it('enforces full ComplianceCheck checklist before APPROVED decision', async () => {
    scheme = await Scheme.create({
      schemeCode: 'KC-2026-0001',
      hostId: hostUser._id,
      title: 'Emerald Monthly Draw Kuri',
      mode: SCHEME_MODES.DRAW,
      jurisdiction: 'IN-KL',
      totalValue: toDecimal128('100000.00'),
      memberCapacity: 10,
      totalCycles: 10,
      installmentAmount: toDecimal128('10000.00'),
      commissionPercent: toDecimal128('5.00'),
      complianceStatus: COMPLIANCE_STATUS.PENDING_REVIEW,
      status: SCHEME_STATUS.DRAFT,
      liveOperationsEnabled: false,
    });

    await assert.rejects(
      () =>
        ComplianceCheck.create({
          schemeId: scheme._id,
          hostId: hostUser._id,
          jurisdiction: 'IN-KL',
          checklist: {
            hostKycVerified: true,
            schemeAgreementSigned: false,
            jurisdictionDrawPermitted: true,
            escrowOrSecurityDepositVerified: true,
          },
          reviewedBy: adminUser._id,
          decision: COMPLIANCE_DECISIONS.APPROVED,
        }),
      /COMPLIANCE_GATE_BLOCKED/
    );

    const approvedCheck = await ComplianceCheck.create({
      schemeId: scheme._id,
      hostId: hostUser._id,
      jurisdiction: 'IN-KL',
      legalPermitNumber: 'KL-PERMIT-2026-99',
      checklist: {
        hostKycVerified: true,
        schemeAgreementSigned: true,
        jurisdictionDrawPermitted: true,
        escrowOrSecurityDepositVerified: true,
      },
      reviewedBy: adminUser._id,
      decision: COMPLIANCE_DECISIONS.APPROVED,
      reviewedAt: new Date(),
    });
    assert.equal(approvedCheck.decision, COMPLIANCE_DECISIONS.APPROVED);

    scheme.complianceStatus = COMPLIANCE_STATUS.APPROVED;
    scheme.status = SCHEME_STATUS.ACTIVE;
    scheme.liveOperationsEnabled = true;
    await scheme.save();
    assert.equal(scheme.toJSON().totalValue, '100000.00');
  });

  it('enforces unique (schemeId, memberNumber) and unique (schemeId, cycleNumber, memberId) on installments', async () => {
    member1 = await Member.create({
      schemeId: scheme._id,
      hostId: hostUser._id,
      memberNumber: 'M-001',
      fullName: 'Amina Rahman',
      phone: '+919333333331',
    });

    member2 = await Member.create({
      schemeId: scheme._id,
      hostId: hostUser._id,
      memberNumber: 'M-002',
      fullName: 'Bilal Nair',
      phone: '+919333333332',
    });

    await assert.rejects(
      () =>
        Member.create({
          schemeId: scheme._id,
          hostId: hostUser._id,
          memberNumber: 'M-001',
          fullName: 'Duplicate Member Number',
          phone: '+919333333339',
        }),
      (err) => err.code === 11000
    );

    const inst = await Installment.create({
      schemeId: scheme._id,
      memberId: member1._id,
      cycleNumber: 1,
      dueDate: new Date(),
      amountDue: toDecimal128('10000.00'),
      amountPaid: toDecimal128('10000.00'),
      paymentStatus: PAYMENT_STATUS.PAID,
      paidAt: new Date(),
      recordedBy: hostUser._id,
    });
    assert.equal(inst.toJSON().amountPaid, '10000.00');

    await assert.rejects(
      () =>
        Installment.create({
          schemeId: scheme._id,
          memberId: member1._id,
          cycleNumber: 1,
          dueDate: new Date(),
          amountDue: toDecimal128('10000.00'),
          recordedBy: hostUser._id,
        }),
      (err) => err.code === 11000
    );
  });

  it('enforces partial unique anti-respin lock and immutability on DrawSession', async () => {
    const now = new Date();
    const draw1 = await DrawSession.create({
      drawSessionId: 'DRW-20261208-0001',
      schemeId: scheme._id,
      hostId: hostUser._id,
      cycleNumber: 1,
      idempotencyKey: 'idem-cycle-1-first',
      status: DRAW_STATUS.FINALIZED,
      participantSnapshot: [
        { memberId: member1._id, memberNumber: 'M-001', fullName: member1.fullName, wheelIndex: 0 },
        { memberId: member2._id, memberNumber: 'M-002', fullName: member2.fullName, wheelIndex: 1 },
      ],
      serverSeedHash: sha256Hex('seed-1'),
      serverSeedRevealed: 'seed-1',
      winner: {
        memberId: member1._id,
        memberNumber: 'M-001',
        fullName: member1.fullName,
        wheelIndex: 0,
        prizeAmount: toDecimal128('95000.00'),
      },
      verificationHash: sha256Hex('verify-1'),
      initializedAt: now,
      finalizedAt: now,
      isImmutable: true,
    });

    assert.equal(draw1.toJSON().winner.prizeAmount, '95000.00');

    // Duplicate finalized/initialized draw for the same cycle must fail at MongoDB index level
    await assert.rejects(
      () =>
        DrawSession.create({
          drawSessionId: 'DRW-20261208-0002',
          schemeId: scheme._id,
          hostId: hostUser._id,
          cycleNumber: 1,
          idempotencyKey: 'idem-cycle-1-respin',
          status: DRAW_STATUS.FINALIZED,
          participantSnapshot: [
            { memberId: member1._id, memberNumber: 'M-001', fullName: member1.fullName, wheelIndex: 0 },
          ],
          serverSeedHash: sha256Hex('seed-2'),
          serverSeedRevealed: 'seed-2',
          winner: {
            memberId: member2._id,
            memberNumber: 'M-002',
            fullName: member2.fullName,
            wheelIndex: 0,
            prizeAmount: toDecimal128('95000.00'),
          },
          verificationHash: sha256Hex('verify-2'),
          initializedAt: now,
          finalizedAt: now,
          isImmutable: true,
        }),
      (err) => err.code === 11000
    );

    // Direct tampering (update/delete) must be rejected by Mongoose immutability hooks
    await assert.rejects(
      () =>
        DrawSession.updateOne(
          { _id: draw1._id },
          { $set: { 'winner.memberNumber': 'M-002' } }
        ),
      /IMMUTABLE_RECORD/
    );
    await assert.rejects(() => DrawSession.deleteOne({ _id: draw1._id }), /IMMUTABLE_RECORD/);

    // Controlled Super Admin cancellation transition succeeds while preserving winner snapshot
    const cancelReq = await DrawCancellationRequest.create({
      drawSessionId: draw1.drawSessionId,
      schemeId: scheme._id,
      requestedBy: hostUser._id,
      reasonCode: CANCELLATION_REASON_CODES.DISPUTED_ELIGIBILITY,
      reasonDetails: 'Cheque dishonored after draw execution.',
    });

    await DrawSession.updateOne(
      { _id: draw1._id },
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

    // After cancellation, a corrective draw for cycle 1 is permitted by the partial unique index
    const correctiveDraw = await DrawSession.create({
      drawSessionId: 'DRW-20261208-0003',
      schemeId: scheme._id,
      hostId: hostUser._id,
      cycleNumber: 1,
      idempotencyKey: 'idem-cycle-1-corrective',
      status: DRAW_STATUS.FINALIZED,
      participantSnapshot: [
        { memberId: member2._id, memberNumber: 'M-002', fullName: member2.fullName, wheelIndex: 0 },
      ],
      serverSeedHash: sha256Hex('seed-3'),
      serverSeedRevealed: 'seed-3',
      winner: {
        memberId: member2._id,
        memberNumber: 'M-002',
        fullName: member2.fullName,
        wheelIndex: 0,
        prizeAmount: toDecimal128('95000.00'),
      },
      verificationHash: sha256Hex('verify-3'),
      initializedAt: now,
      finalizedAt: now,
      isImmutable: true,
    });
    assert.equal(correctiveDraw.status, DRAW_STATUS.FINALIZED);
  });

  it('enforces append-only immutability on DrawAuditLog', async () => {
    const log = await DrawAuditLog.create({
      eventType: DRAW_AUDIT_EVENTS.DRAW_FINALIZED,
      drawSessionId: 'DRW-20261208-0003',
      schemeId: scheme._id,
      actorId: hostUser._id,
      actorRole: ROLES.CHITTY_HOST,
      previousLogHash: 'GENESIS',
      eventHash: sha256Hex('event-1'),
      payloadSnapshot: { cycleNumber: 1 },
    });
    assert.ok(log._id);

    await assert.rejects(
      () => DrawAuditLog.updateOne({ _id: log._id }, { $set: { eventType: 'TAMPERED' } }),
      /IMMUTABLE_RECORD/
    );
    await assert.rejects(() => DrawAuditLog.deleteMany({}), /IMMUTABLE_RECORD/);
  });
});

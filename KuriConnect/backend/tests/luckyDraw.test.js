import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_luckydraw_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.BCRYPT_ROUNDS = '10';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { DrawAuditLog, DrawSession, Member, Scheme, User, ensureAllIndexes } = await import(
  '../src/models/index.js'
);
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const {
  CANCELLATION_REASON_CODES,
  COMPLIANCE_STATUS,
  DRAW_AUDIT_EVENTS,
  DRAW_STATUS,
  KYC_STATUS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
  USER_STATUS,
} = await import('../src/config/constants.js');
const { toDecimal128 } = await import('../src/utils/decimal.js');

const app = createApp();

describe('Phase 5: Lucky Draw Backend APIs, CSPRNG Security, Anti-Respin & Audited Cancellation', () => {
  let hostToken = '';
  let hostUser;
  let schemeId = '';
  let draftSchemeId = '';
  let m1Id = '';
  let m2Id = '';
  let cycle1DrawSessionId = '';

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();
    await seedReferenceData();

    const passwordHash = await bcrypt.hash('LuckyDraw!2026', 10);

    hostUser = await User.create({
      email: 'draw.host@kuriconnect.local',
      phone: '+919777777772',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Draw Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Emerald Lucky Kuri',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    const hRes = await request(app).post('/api/v1/auth/login').send({
      email: 'draw.host@kuriconnect.local',
      password: 'LuckyDraw!2026',
    });
    hostToken = hRes.body.data.tokens.accessToken;

    const draftScheme = await Scheme.create({
      schemeCode: 'KC-DRAFT-LOCKED',
      hostId: hostUser._id,
      title: 'Locked Draft Scheme',
      mode: SCHEME_MODES.DRAW,
      jurisdiction: 'IN-KL',
      totalValue: toDecimal128('50000.00'),
      memberCapacity: 5,
      totalCycles: 5,
      installmentAmount: toDecimal128('10000.00'),
      complianceStatus: COMPLIANCE_STATUS.DRAFT,
      status: SCHEME_STATUS.DRAFT,
      liveOperationsEnabled: false,
    });
    draftSchemeId = draftScheme._id.toString();

    const sRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-DRAW-2026-01',
        title: 'Emerald Monthly Lucky Kuri',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 100000,
        memberCapacity: 10,
        commissionPercent: 5,
        rules: {
          allowDuplicateWinners: false,
          requireZeroArrears: true,
        },
      });
    schemeId = sRes.body.data.scheme._id;

    const m1 = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-001', fullName: 'Aisha Khan', phone: '+919800000001' });
    m1Id = m1.body.data.member._id;

    const m2 = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-002', fullName: 'Dev Nair', phone: '+919800000002' });
    m2Id = m2.body.data.member._id;

    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-003', fullName: 'Sara Thomas', phone: '+919800000003' });

    // Pay Cycle 1 for M-001 and M-002; leave M-003 unpaid for Cycle 1
    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: m1Id, cycleNumber: 1, amountPaid: 10000 });
    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: m2Id, cycleNumber: 1, amountPaid: 10000 });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('blocks Lucky Draw execution on a non-active/locked scheme and logs attempt', async () => {
    const res = await request(app)
      .post(`/api/v1/host/schemes/${draftSchemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ cycleNumber: 1, idempotencyKey: 'blocked-attempt-1' });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'COMPLIANCE_GATE_BLOCKED');

    const audit = await DrawAuditLog.findOne({
      schemeId: draftSchemeId,
      eventType: DRAW_AUDIT_EVENTS.COMPLIANCE_GATE_BLOCKED,
    });
    assert.ok(audit);
  });

  it('evaluates eligibility dynamically and executes server-side CSPRNG draw immediately on active scheme', async () => {
    const eligRes = await request(app)
      .get(`/api/v1/host/schemes/${schemeId}/lucky-draw/eligible-members?cycle=1`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(eligRes.status, 200);
    assert.equal(eligRes.body.data.eligibleMembers.length, 2);
    assert.equal(eligRes.body.data.excludedMembers.length, 1);
    assert.equal(eligRes.body.data.excludedMembers[0].memberNumber, 'M-003');

    const execRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .set('Idempotency-Key', 'cycle-1-draw-key-001')
      .send({ cycleNumber: 1 });
    assert.equal(execRes.status, 201);

    const session = execRes.body.data.drawSession;
    cycle1DrawSessionId = session.drawSessionId;
    assert.equal(session.status, DRAW_STATUS.FINALIZED);
    assert.equal(session.isImmutable, true);
    assert.equal(session.participantSnapshot.length, 2);
    assert.equal(session.winner.prizeAmount, '95000.00');
    assert.ok(['M-001', 'M-002'].includes(session.winner.memberNumber));

    // Safe idempotent replay returns the exact same drawSession
    const replayRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .set('Idempotency-Key', 'cycle-1-draw-key-001')
      .send({ cycleNumber: 1 });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.body.data.drawSession.drawSessionId, cycle1DrawSessionId);
  });

  it('prevents host re-spinning for the same cycle and logs UNAUTHORIZED_RESPIN_ATTEMPT', async () => {
    const respinRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .set('Idempotency-Key', 'cycle-1-respin-attempt')
      .send({ cycleNumber: 1 });
    assert.equal(respinRes.status, 409);
    assert.equal(respinRes.body.error.code, 'CONFLICT');

    const audit = await DrawAuditLog.findOne({
      schemeId,
      eventType: DRAW_AUDIT_EVENTS.UNAUTHORIZED_RESPIN_ATTEMPT,
    });
    assert.ok(audit);
  });

  it('verifies cryptographic hash and hash-chained audit logs via /lucky-draw/verify', async () => {
    const verifyRes = await request(app)
      .get(`/api/v1/lucky-draw/verify/${cycle1DrawSessionId}`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.verified, true);
    assert.equal(verifyRes.body.data.checks.seedMatches, true);
    assert.equal(verifyRes.body.data.checks.hashMatches, true);
    assert.equal(verifyRes.body.data.checks.auditChainValid, true);
  });

  it('supports audited host cancellation without admin approval, preserving snapshot and enabling corrective draw', async () => {
    const cancelRes = await request(app)
      .post(`/api/v1/host/lucky-draw/${cycle1DrawSessionId}/cancellation-request`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        reasonCode: CANCELLATION_REASON_CODES.DISPUTED_ELIGIBILITY,
        reasonDetails: 'Member cheque bounced during bank clearing window.',
      });
    assert.equal(cancelRes.status, 201);
    assert.equal(cancelRes.body.data.drawSession.status, DRAW_STATUS.CANCELLED);

    // Original winner snapshot remains preserved on cancelled session
    const cancelledDoc = await DrawSession.findOne({ drawSessionId: cycle1DrawSessionId });
    assert.ok(cancelledDoc.winner.memberNumber);

    // Corrective draw for cycle 1 is now permitted
    const correctiveRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .set('Idempotency-Key', 'cycle-1-corrective-key')
      .send({ cycleNumber: 1 });
    assert.equal(correctiveRes.status, 201);
    const correctiveWinnerId = correctiveRes.body.data.drawSession.winner.memberId;

    // Duplicate winner prevention in Cycle 2: Cycle 1 winner must be excluded
    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: m1Id, cycleNumber: 2, amountPaid: 10000 });
    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: m2Id, cycleNumber: 2, amountPaid: 10000 });

    const cycle2Elig = await request(app)
      .get(`/api/v1/host/schemes/${schemeId}/lucky-draw/eligible-members?cycle=2`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(cycle2Elig.status, 200);
    assert.equal(cycle2Elig.body.data.eligibleMembers.length, 1);
    assert.notEqual(cycle2Elig.body.data.eligibleMembers[0].memberId, correctiveWinnerId);

    // Concurrent Cycle 2 draw protection: only 1 succeeds, other gets 409
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
        .set('Authorization', `Bearer ${hostToken}`)
        .set('Idempotency-Key', 'cycle-2-race-a')
        .send({ cycleNumber: 2 }),
      request(app)
        .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
        .set('Authorization', `Bearer ${hostToken}`)
        .set('Idempotency-Key', 'cycle-2-race-b')
        .send({ cycleNumber: 2 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const wonMembers = await Member.find({ schemeId, hasWon: true });
    assert.equal(wonMembers.length, 2);
  });
});

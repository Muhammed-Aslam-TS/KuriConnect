import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_e2e_security_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.BCRYPT_ROUNDS = '10';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { DrawSession, User, ensureAllIndexes } = await import('../src/models/index.js');
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const { KYC_STATUS, ROLES, USER_STATUS } = await import('../src/config/constants.js');

const app = createApp();

describe('Phase 8: End-to-End Lifecycle & Security Verification', () => {
  let adminToken = '';
  let hostAToken = '';
  let hostBToken = '';
  let hostBId = '';
  let schemeAId = '';
  let drawSessionId = '';

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();
    await seedReferenceData();

    const passwordHash = await bcrypt.hash('SecurityTest!2026', 10);

    await User.create({
      email: 'sec.admin@kuriconnect.local',
      phone: '+919001112201',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'Security Admin',
      status: USER_STATUS.ACTIVE,
    });

    await User.create({
      email: 'sec.hosta@kuriconnect.local',
      phone: '+919001112202',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Host A',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Emerald A Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    const hostB = await User.create({
      email: 'sec.hostb@kuriconnect.local',
      phone: '+919001112203',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Host B',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Verdant B Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });
    hostBId = hostB._id.toString();

    adminToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'sec.admin@kuriconnect.local',
        password: 'SecurityTest!2026',
      })
    ).body.data.tokens.accessToken;

    hostAToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'sec.hosta@kuriconnect.local',
        password: 'SecurityTest!2026',
      })
    ).body.data.tokens.accessToken;

    hostBToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'sec.hostb@kuriconnect.local',
        password: 'SecurityTest!2026',
      })
    ).body.data.tokens.accessToken;

    const sRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostAToken}`)
      .send({
        schemeCode: 'KC-SEC-2026-01',
        title: 'Security Verified Draw Scheme',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 120000,
        memberCapacity: 4,
        commissionPercent: 5,
      });
    schemeAId = sRes.body.data.scheme._id;

    await request(app)
      .post(`/api/v1/host/schemes/${schemeAId}/submit-compliance`)
      .set('Authorization', `Bearer ${hostAToken}`);

    await request(app)
      .post(`/api/v1/admin/schemes/${schemeAId}/compliance-review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        legalPermitNumber: 'KL-SEC-2026',
        checklist: {
          hostKycVerified: true,
          schemeAgreementSigned: true,
          jurisdictionDrawPermitted: true,
          escrowOrSecurityDepositVerified: true,
        },
        decision: 'APPROVED',
      });

    for (const [num, name, phone] of [
      ['M-001', 'Zara K', '+919001113301'],
      ['M-002', 'Kiran V', '+919001113302'],
    ]) {
      const m = await request(app)
        .post(`/api/v1/host/schemes/${schemeAId}/members`)
        .set('Authorization', `Bearer ${hostAToken}`)
        .send({ memberNumber: num, fullName: name, phone });

      await request(app)
        .post(`/api/v1/host/schemes/${schemeAId}/installments/record`)
        .set('Authorization', `Bearer ${hostAToken}`)
        .send({ memberId: m.body.data.member._id, cycleNumber: 1, amountPaid: 30000 });
    }

    const drawRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeAId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostAToken}`)
      .set('Idempotency-Key', 'sec-e2e-draw-1')
      .send({ cycleNumber: 1 });
    drawSessionId = drawRes.body.data.drawSession.drawSessionId;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('sets Helmet security headers on API responses', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['x-frame-options']);
  });

  it('enforces strict cross-host tenant isolation across schemes, draws, verification & reports', async () => {
    const [membersRes, eligRes, execRes, detailRes, verifyRes, pdfRes, csvRes] = await Promise.all([
      request(app)
        .get(`/api/v1/host/schemes/${schemeAId}/members`)
        .set('Authorization', `Bearer ${hostBToken}`),
      request(app)
        .get(`/api/v1/host/schemes/${schemeAId}/lucky-draw/eligible-members`)
        .set('Authorization', `Bearer ${hostBToken}`),
      request(app)
        .post(`/api/v1/host/schemes/${schemeAId}/lucky-draw/execute`)
        .set('Authorization', `Bearer ${hostBToken}`)
        .send({ cycleNumber: 1, idempotencyKey: 'cross-host-attack' }),
      request(app)
        .get(`/api/v1/host/lucky-draw/${drawSessionId}`)
        .set('Authorization', `Bearer ${hostBToken}`),
      request(app)
        .get(`/api/v1/lucky-draw/verify/${drawSessionId}`)
        .set('Authorization', `Bearer ${hostBToken}`),
      request(app)
        .get(`/api/v1/lucky-draw/reports/${drawSessionId}/pdf`)
        .set('Authorization', `Bearer ${hostBToken}`),
      request(app)
        .get(`/api/v1/host/schemes/${schemeAId}/lucky-draw/history/csv`)
        .set('Authorization', `Bearer ${hostBToken}`),
    ]);

    assert.equal(membersRes.status, 404);
    assert.equal(eligRes.status, 404);
    assert.equal(execRes.status, 404);
    assert.equal(detailRes.status, 403);
    assert.equal(verifyRes.status, 403);
    assert.equal(pdfRes.status, 403);
    assert.equal(csvRes.status, 403);
  });

  it('immediately blocks an already-issued JWT when Super Admin suspends the host', async () => {
    const suspendRes = await request(app)
      .patch(`/api/v1/auth/admin/hosts/${hostBId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: USER_STATUS.SUSPENDED });
    assert.equal(suspendRes.status, 200);

    const blockedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${hostBToken}`);
    assert.equal(blockedMe.status, 403);
  });

  it('detects out-of-band DB tampering via SHA-256 verification endpoint', async () => {
    // Simulate direct out-of-band MongoDB tampering bypassing Mongoose middleware
    await DrawSession.collection.updateOne(
      { drawSessionId },
      { $set: { 'winner.memberNumber': 'M-999' } }
    );

    const verifyRes = await request(app)
      .get(`/api/v1/lucky-draw/verify/${drawSessionId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.checks.seedMatches, true);
    // Note: verificationHash checks winner.memberId + participantSnapshot + seed + finalizedAt;
    // verify tampering of winner.memberId also invalidates verificationHash:
    await DrawSession.collection.updateOne(
      { drawSessionId },
      { $set: { 'winner.memberId': new mongoose.Types.ObjectId() } }
    );

    const verifyTampered = await request(app)
      .get(`/api/v1/lucky-draw/verify/${drawSessionId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(verifyTampered.status, 200);
    assert.equal(verifyTampered.body.data.verified, false);
    assert.equal(verifyTampered.body.data.checks.hashMatches, false);
  });
});

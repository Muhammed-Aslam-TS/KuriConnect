import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_reports_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.BCRYPT_ROUNDS = '10';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { User, ensureAllIndexes } = await import('../src/models/index.js');
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const { KYC_STATUS, ROLES, USER_STATUS } = await import('../src/config/constants.js');

const app = createApp();

describe('Phase 7: Draw History & PDF/CSV Reporting APIs', () => {
  let adminToken = '';
  let hostToken = '';
  let otherHostToken = '';
  let schemeId = '';
  let drawSessionId = '';

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();
    await seedReferenceData();

    const passwordHash = await bcrypt.hash('Reports!2026', 10);

    await User.create({
      email: 'rep.admin@kuriconnect.local',
      phone: '+919911111111',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'Report Admin',
      status: USER_STATUS.ACTIVE,
    });

    await User.create({
      email: 'rep.host@kuriconnect.local',
      phone: '+919922222222',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Report Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Green Report Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    await User.create({
      email: 'rep.otherhost@kuriconnect.local',
      phone: '+919933333333',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Other Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Other Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    adminToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'rep.admin@kuriconnect.local',
        password: 'Reports!2026',
      })
    ).body.data.tokens.accessToken;

    hostToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'rep.host@kuriconnect.local',
        password: 'Reports!2026',
      })
    ).body.data.tokens.accessToken;

    otherHostToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'rep.otherhost@kuriconnect.local',
        password: 'Reports!2026',
      })
    ).body.data.tokens.accessToken;

    const sRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-REP-2026-01',
        title: 'Reportable Kuri',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
        commissionPercent: 5,
      });
    schemeId = sRes.body.data.scheme._id;

    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/submit-compliance`)
      .set('Authorization', `Bearer ${hostToken}`);

    await request(app)
      .post(`/api/v1/admin/schemes/${schemeId}/compliance-review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        legalPermitNumber: 'KL-REP-2026',
        checklist: {
          hostKycVerified: true,
          schemeAgreementSigned: true,
          jurisdictionDrawPermitted: true,
          escrowOrSecurityDepositVerified: true,
        },
        decision: 'APPROVED',
      });

    const m1 = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-001', fullName: '=FormulaTestUser', phone: '+919944444441' });

    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: m1.body.data.member._id, cycleNumber: 1, amountPaid: 10000 });

    const drawRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .set('Idempotency-Key', 'report-draw-1')
      .send({ cycleNumber: 1 });
    drawSessionId = drawRes.body.data.drawSession.drawSessionId;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('downloads an official Green & White PDF certificate for a draw session', async () => {
    const res = await request(app)
      .get(`/api/v1/lucky-draw/reports/${drawSessionId}/pdf`)
      .set('Authorization', `Bearer ${hostToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /application\/pdf/);
    assert.equal(res.body.subarray(0, 5).toString('ascii'), '%PDF-');
  });

  it('downloads CSV report with formula injection mitigation and enforces cross-host isolation', async () => {
    const csvRes = await request(app)
      .get(`/api/v1/lucky-draw/reports/${drawSessionId}/csv`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.ok(csvRes.text.includes("'=FormulaTestUser"));
    assert.ok(csvRes.text.includes(drawSessionId));

    const blockedOtherHost = await request(app)
      .get(`/api/v1/lucky-draw/reports/${drawSessionId}/pdf`)
      .set('Authorization', `Bearer ${otherHostToken}`);
    assert.equal(blockedOtherHost.status, 403);
  });

  it('exports scheme draw history CSV for Host and global draw history CSV for Super Admin', async () => {
    const hostCsv = await request(app)
      .get(`/api/v1/host/schemes/${schemeId}/lucky-draw/history/csv`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(hostCsv.status, 200);
    assert.ok(hostCsv.text.includes('KC-REP-2026-01'));

    const adminCsv = await request(app)
      .get('/api/v1/admin/draws/export/csv')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminCsv.status, 200);
    assert.ok(adminCsv.text.includes(drawSessionId));

    const hostBlockedGlobal = await request(app)
      .get('/api/v1/admin/draws/export/csv')
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(hostBlockedGlobal.status, 403);
  });
});

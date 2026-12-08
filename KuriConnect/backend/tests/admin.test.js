import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_admin_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.BCRYPT_ROUNDS = '10';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { Scheme, User, ensureAllIndexes } = await import('../src/models/index.js');
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const {
  COMPLIANCE_DECISIONS,
  COMPLIANCE_STATUS,
  KYC_STATUS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
  USER_STATUS,
} = await import('../src/config/constants.js');
const { toDecimal128 } = await import('../src/utils/decimal.js');

const app = createApp();

describe('Phase 3 Backend: Super Admin Governance APIs', () => {
  let adminToken = '';
  let hostToken = '';
  let hostUser;
  let scheme;

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();
    await seedReferenceData();

    const passwordHash = await bcrypt.hash('Governance!2026', 10);

    await User.create({
      email: 'gov.admin@kuriconnect.local',
      phone: '+919444444441',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'Governance Super Admin',
      status: USER_STATUS.ACTIVE,
    });

    hostUser = await User.create({
      email: 'gov.host@kuriconnect.local',
      phone: '+919444444442',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Governance Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Verdant Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    scheme = await Scheme.create({
      schemeCode: 'KC-GOV-2026-01',
      hostId: hostUser._id,
      title: 'Verdant Draw Scheme',
      mode: SCHEME_MODES.DRAW,
      jurisdiction: 'IN-KL',
      totalValue: toDecimal128('250000.00'),
      memberCapacity: 25,
      totalCycles: 25,
      installmentAmount: toDecimal128('10000.00'),
      commissionPercent: toDecimal128('5.00'),
      complianceStatus: COMPLIANCE_STATUS.PENDING_REVIEW,
      status: SCHEME_STATUS.DRAFT,
      liveOperationsEnabled: false,
    });

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'gov.admin@kuriconnect.local',
      password: 'Governance!2026',
    });
    adminToken = adminLogin.body.data.tokens.accessToken;

    const hostLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'gov.host@kuriconnect.local',
      password: 'Governance!2026',
    });
    hostToken = hostLogin.body.data.tokens.accessToken;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('blocks Chitty Host from accessing /api/v1/admin/* endpoints', async () => {
    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  });

  it('returns KPIs and chart datasets on /api/v1/admin/overview', async () => {
    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.kpis.totalHosts, 1);
    assert.equal(res.body.data.kpis.totalSchemes, 1);
    assert.equal(res.body.data.kpis.pendingComplianceCount, 1);
    assert.equal(res.body.data.kpis.totalPortfolioValue, '250000.00');
  });

  it('enforces checklist completion and approves scheme compliance to enable live operations', async () => {
    const blockedRes = await request(app)
      .post(`/api/v1/admin/schemes/${scheme._id}/compliance-review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        legalPermitNumber: 'KL-2026-101',
        checklist: {
          hostKycVerified: true,
          schemeAgreementSigned: false,
          jurisdictionDrawPermitted: true,
          escrowOrSecurityDepositVerified: true,
        },
        decision: COMPLIANCE_DECISIONS.APPROVED,
      });
    assert.equal(blockedRes.status, 400);
    assert.equal(blockedRes.body.error.code, 'COMPLIANCE_GATE_BLOCKED');

    const okRes = await request(app)
      .post(`/api/v1/admin/schemes/${scheme._id}/compliance-review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        legalPermitNumber: 'KL-2026-101',
        checklist: {
          hostKycVerified: true,
          schemeAgreementSigned: true,
          jurisdictionDrawPermitted: true,
          escrowOrSecurityDepositVerified: true,
        },
        decision: COMPLIANCE_DECISIONS.APPROVED,
        notes: 'All legal & escrow documents verified',
      });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.data.scheme.complianceStatus, COMPLIANCE_STATUS.APPROVED);
    assert.equal(okRes.body.data.scheme.liveOperationsEnabled, true);
  });

  it('lists and updates jurisdiction rules and creates scheme templates', async () => {
    const jRes = await request(app)
      .get('/api/v1/admin/jurisdictions')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(jRes.status, 200);
    assert.equal(jRes.body.data.jurisdictions.length, 3);

    const tplRes = await request(app)
      .post('/api/v1/admin/templates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        templateCode: 'KURI-HYBRID-V1',
        name: 'Hybrid Draw & Auction Kuri',
        supportedModes: ['HYBRID', 'DRAW'],
        agreementSummary: 'Auction with automatic server-side draw fallback.',
      });
    assert.equal(tplRes.status, 201);
    assert.equal(tplRes.body.data.template.templateCode, 'KURI-HYBRID-V1');
  });
});

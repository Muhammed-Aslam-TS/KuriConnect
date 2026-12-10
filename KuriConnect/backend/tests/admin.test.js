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
  COMPLIANCE_STATUS,
  KYC_STATUS,
  ROLES,
  SCHEME_MODES,
  SCHEME_STATUS,
  USER_STATUS,
} = await import('../src/config/constants.js');
const { toDecimal128 } = await import('../src/utils/decimal.js');

const app = createApp();

describe('Phase 3 Backend: Super Admin Read-Only Views & Premium Plans Management', () => {
  let adminToken = '';
  let hostToken = '';
  let hostUser;
  let scheme;
  let createdPlanId = '';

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
      complianceStatus: COMPLIANCE_STATUS.APPROVED,
      status: SCHEME_STATUS.ACTIVE,
      liveOperationsEnabled: true,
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

  it('provides read-only overview, schemes, jurisdictions & templates without approval actions', async () => {
    const overviewRes = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.body.data.kpis.totalHosts, 1);
    assert.equal(overviewRes.body.data.kpis.activeSchemes, 1);
    assert.equal(overviewRes.body.data.kpis.totalPortfolioValue, '250000.00');

    const jRes = await request(app)
      .get('/api/v1/admin/jurisdictions')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(jRes.status, 200);
    assert.equal(jRes.body.data.jurisdictions.length, 3);

    // Approval endpoints on schemes remain disabled
    const complianceActionRes = await request(app)
      .post(`/api/v1/admin/schemes/${scheme._id}/compliance-review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED' });
    assert.equal(complianceActionRes.status, 404);
  });

  it('allows Super Admin to edit Jurisdictions, Templates, Hosts, and Razorpay Transactions', async () => {
    // 1. Jurisdiction upsert & edit
    const createJurRes = await request(app)
      .post('/api/v1/admin/jurisdictions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        jurisdictionCode: 'IN-MH',
        name: 'Maharashtra (Chit Regulated)',
        permittedModes: ['AUCTION', 'HYBRID'],
        maxCommissionPercent: 5,
        requiresGovernmentPermit: true,
        requiresSecurityDeposit: true,
      });
    assert.equal(createJurRes.status, 200);
    assert.equal(createJurRes.body.data.jurisdiction.jurisdictionCode, 'IN-MH');

    const editJurRes = await request(app)
      .patch('/api/v1/admin/jurisdictions/IN-MH')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Maharashtra (All Modes)',
        permittedModes: ['AUCTION', 'DRAW', 'HYBRID'],
        maxCommissionPercent: 6,
      });
    assert.equal(editJurRes.status, 200);
    assert.deepEqual(editJurRes.body.data.jurisdiction.permittedModes, [
      'AUCTION',
      'DRAW',
      'HYBRID',
    ]);

    // 2. Scheme Template create & edit
    const createTplRes = await request(app)
      .post('/api/v1/admin/templates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        templateCode: 'KURI-CUSTOM-EDIT-V1',
        name: 'Custom Configurable Template',
        supportedModes: ['DRAW'],
        agreementSummary: 'Configurable template agreement text.',
      });
    assert.equal(createTplRes.status, 201);
    const tplId = createTplRes.body.data.template._id;

    const editTplRes = await request(app)
      .patch(`/api/v1/admin/templates/${tplId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Template Name',
        supportedModes: ['DRAW', 'HYBRID'],
        defaultRules: { allowDuplicateWinners: true },
      });
    assert.equal(editTplRes.status, 200);
    assert.equal(editTplRes.body.data.template.name, 'Updated Template Name');
    assert.equal(editTplRes.body.data.template.defaultRules.allowDuplicateWinners, true);

    // 3. Chitty Host directory edit (profile, KYC, plan assignment)
    const editHostRes = await request(app)
      .patch(`/api/v1/admin/hosts/${hostUser._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Updated Governance Host',
        businessName: 'Verdant FinTech Chits',
        jurisdiction: 'IN-MH',
        licenseNumber: 'MH-REG-9988',
        kycStatus: 'VERIFIED',
        planCode: 'GROWTH_PRO',
      });
    assert.equal(editHostRes.status, 200);
    assert.equal(editHostRes.body.data.host.fullName, 'Updated Governance Host');
    assert.equal(editHostRes.body.data.host.hostProfile.licenseNumber, 'MH-REG-9988');
    assert.equal(editHostRes.body.data.host.subscription.planCode, 'GROWTH_PRO');

    // 4. Razorpay Transaction reconciliation edit
    const { PaymentTransaction } = await import('../src/models/index.js');
    const tx = await PaymentTransaction.create({
      hostId: hostUser._id,
      purpose: 'PLAN_SUBSCRIPTION',
      status: 'CREATED',
      amount: toDecimal128('999.00'),
      amountPaise: 99900,
      currency: 'INR',
      receipt: 'rcpt_admin_edit_1',
      razorpayOrderId: 'order_admin_edit_1',
      planId: (await (await import('../src/models/index.js')).PremiumPlan.findOne({
        planCode: 'GROWTH_PRO',
      }))._id,
    });

    const editTxRes = await request(app)
      .patch(`/api/v1/admin/payments/${tx._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'PAID',
        razorpayPaymentId: 'pay_admin_manual_1',
        adminNote: 'Verified manually from Razorpay dashboard',
      });
    assert.equal(editTxRes.status, 200);
    assert.equal(editTxRes.body.data.payment.status, 'PAID');
    assert.equal(editTxRes.body.data.payment.razorpayPaymentId, 'pay_admin_manual_1');
    assert.equal(
      editTxRes.body.data.payment.metadata.adminNote,
      'Verified manually from Razorpay dashboard'
    );
  });

  it('allows Super Admin full CRUD management of Premium Plans', async () => {
    const listSeeded = await request(app)
      .get('/api/v1/admin/plans')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(listSeeded.status, 200);
    assert.equal(listSeeded.body.data.plans.length, 3);

    const createRes = await request(app)
      .post('/api/v1/admin/plans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        planCode: 'SCALE_PLUS',
        name: 'Scale Plus Plan',
        description: 'High-volume chitty plan',
        price: 1999,
        billingCycle: 'MONTHLY',
        maxActiveSchemes: 50,
        maxMembersPerScheme: 300,
        features: ['50 Active Schemes', 'PDF Certificates'],
        isPopular: true,
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.plan.planCode, 'SCALE_PLUS');
    assert.equal(createRes.body.data.plan.price, '1999.00');
    createdPlanId = createRes.body.data.plan._id;

    const updateRes = await request(app)
      .patch(`/api/v1/admin/plans/${createdPlanId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 2499, isActive: false });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.plan.price, '2499.00');
    assert.equal(updateRes.body.data.plan.isActive, false);

    // Chitty Host cannot manage admin plans
    const hostBlocked = await request(app)
      .post('/api/v1/admin/plans')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ planCode: 'HACK' });
    assert.equal(hostBlocked.status, 403);

    const deleteRes = await request(app)
      .delete(`/api/v1/admin/plans/${createdPlanId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(deleteRes.status, 200);
  });
});

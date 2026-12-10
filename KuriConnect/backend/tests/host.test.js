import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_host_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.BCRYPT_ROUNDS = '10';
process.env.RAZORPAY_KEY_ID = '';
process.env.RAZORPAY_KEY_SECRET = '';
process.env.RAZORPAY_WEBHOOK_SECRET = '';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { User, ensureAllIndexes } = await import('../src/models/index.js');
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const { KYC_STATUS, ROLES, USER_STATUS } = await import('../src/config/constants.js');

const app = createApp();

describe('Phase 4 Backend: Chitty Host Scheme, Member, Installment, Auction & Plans APIs', () => {
  let hostToken = '';
  let schemeId = '';
  let member1Id = '';
  let member2Id = '';
  let auctionId = '';

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();
    await seedReferenceData();

    const passwordHash = await bcrypt.hash('HostApi!2026', 10);

    await User.create({
      email: 'hostapi.host@kuriconnect.local',
      phone: '+919555555552',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'HostAPI Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Emerald Host Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    const hRes = await request(app).post('/api/v1/auth/login').send({
      email: 'hostapi.host@kuriconnect.local',
      password: 'HostApi!2026',
    });
    hostToken = hRes.body.data.tokens.accessToken;
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('rejects DRAW scheme creation in IN-TN (auction-only jurisdiction)', async () => {
    const res = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-TN-DRAW-FAIL',
        title: 'Disallowed Draw',
        mode: 'DRAW',
        jurisdiction: 'IN-TN',
        totalValue: 100000,
        memberCapacity: 10,
        commissionPercent: 5,
      });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'COMPLIANCE_GATE_BLOCKED');
  });

  it('creates an active AUCTION scheme immediately without admin approval and runs full auction lifecycle', async () => {
    const createRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-AUCTION-2026-01',
        title: 'Emerald Auction Chitty',
        mode: 'AUCTION',
        jurisdiction: 'IN-KL',
        totalValue: 100000,
        memberCapacity: 10,
        commissionPercent: 5,
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.scheme.status, 'ACTIVE');
    assert.equal(createRes.body.data.scheme.liveOperationsEnabled, true);
    schemeId = createRes.body.data.scheme._id;

    const m1 = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-001', fullName: 'Fathima Ali', phone: '+919666666661' });
    assert.equal(m1.status, 201);
    member1Id = m1.body.data.member._id;

    const m2 = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-002', fullName: 'Rohan Menon', phone: '+919666666662' });
    assert.equal(m2.status, 201);
    member2Id = m2.body.data.member._id;

    const payRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: member1Id, cycleNumber: 1, amountPaid: 10000 });
    assert.equal(payRes.status, 200);
    assert.equal(payRes.body.data.installment.paymentStatus, 'PAID');

    const openRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/auctions/open`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ cycleNumber: 1 });
    assert.equal(openRes.status, 201);
    auctionId = openRes.body.data.auction._id;

    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/auctions/${auctionId}/bid`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: member1Id, bidDiscountPercent: 10 });

    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/auctions/${auctionId}/bid`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: member2Id, bidDiscountPercent: 18 });

    const finRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/auctions/${auctionId}/finalize`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(finRes.status, 200);
    assert.equal(finRes.body.data.auction.status, 'FINALIZED');
    assert.equal(finRes.body.data.auction.winner.memberNumber, 'M-002');
    assert.equal(finRes.body.data.auction.winner.prizeAmount, '77000.00');
  });

  it('allows creating a scheme with optional commissionPercent and serviceCharge omitted or set', async () => {
    const omittedRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-OPT-ZERO-01',
        title: 'Zero Fee Optional Scheme',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
      });
    assert.equal(omittedRes.status, 201);
    assert.equal(omittedRes.body.data.scheme.commissionPercent, '0.00');
    assert.equal(omittedRes.body.data.scheme.serviceCharge, '0.00');

    const withChargeRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-OPT-CHG-02',
        title: 'Service Charge Scheme',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
        serviceCharge: 250,
      });
    assert.equal(withChargeRes.status, 201);
    assert.equal(withChargeRes.body.data.scheme.serviceCharge, '250.00');
  });

  it('lists active Premium Plans and enforces plan limits & feature gates with upgrade', async () => {
    const plansRes = await request(app)
      .get('/api/v1/host/plans')
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(plansRes.status, 200);
    assert.equal(plansRes.body.data.plans.length, 3);
    assert.equal(plansRes.body.data.subscriptionSummary.plan.planCode, 'STARTER_FREE');

    // Currently 3 active schemes exist -> 4th scheme must be blocked by STARTER_FREE (max 3)
    const limitRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-LIMIT-BLOCK-04',
        title: 'Blocked Over Quota Scheme',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
      });
    assert.equal(limitRes.status, 403);
    assert.equal(limitRes.body.error.code, 'PLAN_LIMIT_REACHED');

    // Upgrade to GROWTH_PRO (25 active schemes, 200 members/scheme)
    const upgradeRes = await request(app)
      .post('/api/v1/host/plans/subscribe')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ planCode: 'GROWTH_PRO' });
    assert.equal(upgradeRes.status, 200);
    assert.equal(upgradeRes.body.data.plan.planCode, 'GROWTH_PRO');
    assert.equal(upgradeRes.body.data.usage.maxActiveSchemes, 25);
  });

  it('enforces luckyDrawEnabled and pdfReportsEnabled feature gates per PremiumPlan', async () => {
    const { PremiumPlan } = await import('../src/models/index.js');
    const basicNoDraw = await PremiumPlan.create({
      planCode: 'AUCTION_ONLY_TIER',
      name: 'Auction Basic',
      price: '199.00',
      billingCycle: 'MONTHLY',
      maxActiveSchemes: 10,
      maxMembersPerScheme: 50,
      luckyDrawEnabled: false,
      pdfReportsEnabled: false,
      isActive: true,
    });

    await request(app)
      .post('/api/v1/host/plans/subscribe')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ planId: basicNoDraw._id.toString() });

    const drawBlocked = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/lucky-draw/execute`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ cycleNumber: 1, idempotencyKey: 'feature-locked-draw' });
    assert.equal(drawBlocked.status, 403);
    assert.equal(drawBlocked.body.error.code, 'PLAN_FEATURE_LOCKED');

    // Restore GROWTH_PRO for remaining tests
    await request(app)
      .post('/api/v1/host/plans/subscribe')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ planCode: 'GROWTH_PRO' });
  });

  it('validates and enforces monthly paymentDueDayOfMonth on schemes and installments', async () => {
    const invalidRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-BAD-DUE-01',
        title: 'Invalid Due Day Scheme',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
        paymentDueDayOfMonth: 35,
      });
    assert.equal(invalidRes.status, 400);

    const validRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-DUE-15-01',
        title: '15th Due Day Kuri',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
        paymentDueDayOfMonth: 15,
      });
    assert.equal(validRes.status, 201);
    assert.equal(validRes.body.data.scheme.paymentDueDayOfMonth, 15);

    const dueSchemeId = validRes.body.data.scheme._id;
    await request(app)
      .post(`/api/v1/host/schemes/${dueSchemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-001', fullName: 'Due Test Member', phone: '+919666666699' });

    const instRes = await request(app)
      .get(`/api/v1/host/schemes/${dueSchemeId}/installments?cycle=1`)
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(instRes.status, 200);
    assert.equal(instRes.body.data.paymentDueDayOfMonth, 15);
    assert.equal(new Date(instRes.body.data.dueDate).getUTCDate(), 15);
  });

  it('edits scheme details, recomputes installmentAmount, and enforces enrollment/activity guards', async () => {
    const createRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-EDIT-TEST-01',
        title: 'Original Editable Scheme',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 60000,
        memberCapacity: 6,
        commissionPercent: 2,
        serviceCharge: 100,
        paymentDueDayOfMonth: 8,
      });
    assert.equal(createRes.status, 201);
    const editSchemeId = createRes.body.data.scheme._id;

    // Enroll 2 members
    const m1 = await request(app)
      .post(`/api/v1/host/schemes/${editSchemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-001', fullName: 'Edit Member 1', phone: '+919777777701' });
    await request(app)
      .post(`/api/v1/host/schemes/${editSchemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-002', fullName: 'Edit Member 2', phone: '+919777777702' });

    // Edit title, totalValue, memberCapacity, fees, due day, and suspend temporarily
    const patchRes = await request(app)
      .patch(`/api/v1/host/schemes/${editSchemeId}`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        title: 'Updated Harvest Kuri',
        totalValue: 100000,
        memberCapacity: 10,
        commissionPercent: 4,
        serviceCharge: 250,
        paymentDueDayOfMonth: 20,
        status: 'DRAFT',
        rules: { allowDuplicateWinners: true },
      });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.scheme.title, 'Updated Harvest Kuri');
    assert.equal(patchRes.body.data.scheme.totalValue, '100000.00');
    assert.equal(patchRes.body.data.scheme.memberCapacity, 10);
    assert.equal(patchRes.body.data.scheme.totalCycles, 10);
    assert.equal(patchRes.body.data.scheme.installmentAmount, '10000.00');
    assert.equal(patchRes.body.data.scheme.commissionPercent, '4.00');
    assert.equal(patchRes.body.data.scheme.serviceCharge, '250.00');
    assert.equal(patchRes.body.data.scheme.paymentDueDayOfMonth, 20);
    assert.equal(patchRes.body.data.scheme.status, 'DRAFT');
    assert.equal(patchRes.body.data.scheme.liveOperationsEnabled, false);
    assert.equal(patchRes.body.data.scheme.rules.allowDuplicateWinners, true);

    // Block reducing capacity below 2 enrolled members (minimum schema int is 2; enroll 3rd or test capacity 2 -> ok, so test activity guard + capacity conflict with 3 members)
    await request(app)
      .post(`/api/v1/host/schemes/${editSchemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-003', fullName: 'Edit Member 3', phone: '+919777777703' });

    const capConflictRes = await request(app)
      .patch(`/api/v1/host/schemes/${editSchemeId}`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberCapacity: 2 });
    assert.equal(capConflictRes.status, 409);

    // Record paid installment -> block totalValue change, still allow mode change before any draw/auction
    await request(app)
      .post(`/api/v1/host/schemes/${editSchemeId}/installments/record`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberId: m1.body.data.member._id, cycleNumber: 1, amountPaid: 10000 });

    const valueConflictRes = await request(app)
      .patch(`/api/v1/host/schemes/${editSchemeId}`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ totalValue: 120000 });
    assert.equal(valueConflictRes.status, 409);

    const reactivateRes = await request(app)
      .patch(`/api/v1/host/schemes/${editSchemeId}`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ status: 'ACTIVE', mode: 'HYBRID', paymentDueDayOfMonth: 22 });
    assert.equal(reactivateRes.status, 200);
    assert.equal(reactivateRes.body.data.scheme.liveOperationsEnabled, true);
    assert.equal(reactivateRes.body.data.scheme.mode, 'HYBRID');
    assert.equal(reactivateRes.body.data.scheme.paymentDueDayOfMonth, 22);
  });
});

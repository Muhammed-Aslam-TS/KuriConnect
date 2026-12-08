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

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { User, ensureAllIndexes } = await import('../src/models/index.js');
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const { KYC_STATUS, ROLES, USER_STATUS } = await import('../src/config/constants.js');

const app = createApp();

describe('Phase 4 Backend: Chitty Host Scheme, Member, Installment & Auction APIs', () => {
  let adminToken = '';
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
      email: 'hostapi.admin@kuriconnect.local',
      phone: '+919555555551',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'HostAPI Admin',
      status: USER_STATUS.ACTIVE,
    });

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

    const aRes = await request(app).post('/api/v1/auth/login').send({
      email: 'hostapi.admin@kuriconnect.local',
      password: 'HostApi!2026',
    });
    adminToken = aRes.body.data.tokens.accessToken;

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

  it('creates an AUCTION scheme, enrolls members, records installments, and blocks live auction until approved', async () => {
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

    // Live auction blocked before compliance approval
    const blockedAuction = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/auctions/open`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ cycleNumber: 1 });
    assert.equal(blockedAuction.status, 403);
    assert.equal(blockedAuction.body.error.code, 'COMPLIANCE_GATE_BLOCKED');
  });

  it('runs full auction lifecycle after Super Admin compliance approval', async () => {
    await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/submit-compliance`)
      .set('Authorization', `Bearer ${hostToken}`);

    await request(app)
      .post(`/api/v1/admin/schemes/${schemeId}/compliance-review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        legalPermitNumber: 'KL-AUC-2026-01',
        checklist: {
          hostKycVerified: true,
          schemeAgreementSigned: true,
          jurisdictionDrawPermitted: true,
          escrowOrSecurityDepositVerified: true,
        },
        decision: 'APPROVED',
      });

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
});

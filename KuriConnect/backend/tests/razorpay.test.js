import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/kuriconnect_razorpay_test';
process.env.JWT_ACCESS_SECRET = 'kuriconnect_test_access_secret_minimum_32_characters_long';
process.env.BCRYPT_ROUNDS = '10';
process.env.RAZORPAY_KEY_ID = 'rzp_test_KuriConnectKey01';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_at_least_24_chars_long';
process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_secret_test_2026';

const { resetEnvCache } = await import('../src/config/env.js');
resetEnvCache();

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { Installment, PaymentTransaction, User, ensureAllIndexes } = await import(
  '../src/models/index.js'
);
const { seedReferenceData } = await import('../src/scripts/seedDatabase.js');
const { computeRazorpaySignature, setRazorpayClientFactory } = await import(
  '../src/services/razorpayService.js'
);
const { KYC_STATUS, ROLES, USER_STATUS } = await import('../src/config/constants.js');

const app = createApp();

describe('Razorpay Payment Gateway Integration', () => {
  let adminToken = '';
  let hostToken = '';
  let schemeId = '';
  let memberId = '';
  let orderCounter = 100;

  before(async () => {
    await connectDatabase(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await ensureAllIndexes();
    await seedReferenceData();

    setRazorpayClientFactory(() => ({
      orders: {
        async create(opts) {
          orderCounter += 1;
          return {
            id: `order_TestKuri_${orderCounter}`,
            amount: opts.amount,
            currency: opts.currency,
            receipt: opts.receipt,
          };
        },
      },
    }));

    const passwordHash = await bcrypt.hash('Razorpay!2026', 10);
    await User.create({
      email: 'rzp.admin@kuriconnect.local',
      phone: '+919888888801',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      fullName: 'Razorpay Admin',
      status: USER_STATUS.ACTIVE,
    });

    await User.create({
      email: 'rzp.host@kuriconnect.local',
      phone: '+919888888802',
      passwordHash,
      role: ROLES.CHITTY_HOST,
      fullName: 'Razorpay Host',
      status: USER_STATUS.ACTIVE,
      hostProfile: {
        businessName: 'Emerald Pay Chits',
        jurisdiction: 'IN-KL',
        kycStatus: KYC_STATUS.VERIFIED,
      },
    });

    adminToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'rzp.admin@kuriconnect.local',
        password: 'Razorpay!2026',
      })
    ).body.data.tokens.accessToken;

    hostToken = (
      await request(app).post('/api/v1/auth/login').send({
        email: 'rzp.host@kuriconnect.local',
        password: 'Razorpay!2026',
      })
    ).body.data.tokens.accessToken;

    const sRes = await request(app)
      .post('/api/v1/host/schemes')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        schemeCode: 'KC-RZP-01',
        title: 'Razorpay Installment Kuri',
        mode: 'DRAW',
        jurisdiction: 'IN-KL',
        totalValue: 50000,
        memberCapacity: 5,
      });
    schemeId = sRes.body.data.scheme._id;

    const mRes = await request(app)
      .post(`/api/v1/host/schemes/${schemeId}/members`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ memberNumber: 'M-001', fullName: 'Nadia Ali', phone: '+919888888809' });
    memberId = mRes.body.data.member._id;
  });

  after(async () => {
    setRazorpayClientFactory(null);
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('blocks direct subscription to paid plan when Razorpay is configured and fulfills via verified Razorpay order', async () => {
    const directPaid = await request(app)
      .post('/api/v1/host/plans/subscribe')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ planCode: 'GROWTH_PRO' });
    assert.equal(directPaid.status, 400);

    const orderRes = await request(app)
      .post('/api/v1/host/payments/razorpay/create-order')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ purpose: 'PLAN_SUBSCRIPTION', planCode: 'GROWTH_PRO' });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.data.amountPaise, 99900);
    assert.equal(orderRes.body.data.keyId, process.env.RAZORPAY_KEY_ID);

    const orderId = orderRes.body.data.orderId;
    const paymentId = 'pay_TestKuri_001';

    // Invalid signature must be rejected
    const badVerify = await request(app)
      .post('/api/v1/host/payments/razorpay/verify')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: '0'.repeat(64),
      });
    assert.equal(badVerify.status, 400);

    // Valid HMAC-SHA256 signature fulfills and upgrades plan
    const validSig = computeRazorpaySignature(
      orderId,
      paymentId,
      process.env.RAZORPAY_KEY_SECRET
    );
    const okVerify = await request(app)
      .post('/api/v1/host/payments/razorpay/verify')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
      });
    assert.equal(okVerify.status, 200);
    assert.equal(okVerify.body.data.transaction.status, 'PAID');
    assert.equal(okVerify.body.data.fulfillment.plan.planCode, 'GROWTH_PRO');

    // Idempotent replay succeeds without double fulfillment
    const replay = await request(app)
      .post('/api/v1/host/payments/razorpay/verify')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
      });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.idempotentReplay, true);
  });

  it('settles scheme installment payment via Razorpay webhook signature verification', async () => {
    const orderRes = await request(app)
      .post('/api/v1/host/payments/razorpay/create-order')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        purpose: 'INSTALLMENT_PAYMENT',
        schemeId,
        memberId,
        cycleNumber: 1,
      });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.data.amountPaise, 1000000); // 10,000 INR

    const orderId = orderRes.body.data.orderId;
    const webhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_WebhookKuri_002',
            order_id: orderId,
          },
        },
      },
    });

    const badWebhook = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_sig')
      .send(webhookBody);
    assert.equal(badWebhook.status, 401);

    const validWebhookSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(webhookBody)
      .digest('hex');

    const okWebhook = await request(app)
      .post('/api/v1/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validWebhookSig)
      .send(webhookBody);
    assert.equal(okWebhook.status, 200);
    assert.equal(okWebhook.body.data.status, 'PAID');

    const inst = await Installment.findOne({ schemeId, memberId, cycleNumber: 1 });
    assert.equal(inst.paymentStatus, 'PAID');
    assert.equal(inst.receiptReference, 'pay_WebhookKuri_002');

    const hostPayments = await request(app)
      .get('/api/v1/host/payments')
      .set('Authorization', `Bearer ${hostToken}`);
    assert.equal(hostPayments.status, 200);
    assert.equal(hostPayments.body.data.payments.length, 2);

    const adminPayments = await request(app)
      .get('/api/v1/admin/payments')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminPayments.status, 200);
    assert.equal(adminPayments.body.data.payments.length, 2);

    const txCount = await PaymentTransaction.countDocuments({ status: 'PAID' });
    assert.equal(txCount, 2);
  });
});

import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import {
  ERROR_CODES,
  PAYMENT_PURPOSES,
  PAYMENT_STATUS,
  TRANSACTION_STATUS,
} from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  Installment,
  Member,
  PaymentTransaction,
  PremiumPlan,
  Scheme,
} from '../models/index.js';
import { decimalToString, toDecimal128 } from '../utils/decimal.js';
import { recordInstallmentPayment } from './hostService.js';
import { subscribeHostToPlan } from './planService.js';

let customClientFactory = null;

/**
 * Allows test suites to inject a mock Razorpay SDK client while keeping
 * real HMAC signature verification and MongoDB persistence intact.
 */
export function setRazorpayClientFactory(factoryFn) {
  customClientFactory = factoryFn;
}

function getRazorpayConfig() {
  const env = getEnv();
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError(
      'Razorpay is not configured on this server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend .env.',
      503,
      ERROR_CODES.INTERNAL_ERROR
    );
  }
  return {
    keyId: env.RAZORPAY_KEY_ID,
    keySecret: env.RAZORPAY_KEY_SECRET,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
  };
}

function getRazorpayClient() {
  const { keyId, keySecret } = getRazorpayConfig();
  if (customClientFactory) {
    return customClientFactory({ key_id: keyId, key_secret: keySecret });
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function timingSafeHexEquals(expectedHex, providedHex) {
  if (typeof expectedHex !== 'string' || typeof providedHex !== 'string') return false;
  const a = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  const b = Buffer.from(providedHex.toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeRazorpaySignature(orderId, paymentId, keySecret) {
  return crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

async function fulfillTransaction(tx, hostId, req = null) {
  if (tx.purpose === PAYMENT_PURPOSES.PLAN_SUBSCRIPTION) {
    return subscribeHostToPlan(
      hostId,
      { planId: tx.planId },
      req,
      { fromVerifiedGateway: true }
    );
  }
  if (tx.purpose === PAYMENT_PURPOSES.INSTALLMENT_PAYMENT) {
    const scheme = await Scheme.findById(tx.schemeId);
    const existing = await Installment.findOne({
      schemeId: tx.schemeId,
      memberId: tx.memberId,
      cycleNumber: tx.cycleNumber,
    });
    const prevPaid = existing ? Number(decimalToString(existing.amountPaid) || 0) : 0;
    const txAmount = Number(decimalToString(tx.amount) || 0);
    const installment = await recordInstallmentPayment(hostId, tx.schemeId, {
      memberId: tx.memberId,
      cycleNumber: tx.cycleNumber,
      amountPaid: prevPaid + txAmount,
      receiptReference: tx.razorpayPaymentId || tx.receipt,
    });
    return { installment, schemeCode: scheme?.schemeCode };
  }
  return null;
}

export async function createRazorpayOrder(hostUser, payload) {
  const { keyId } = getRazorpayConfig();
  const razorpay = getRazorpayClient();

  let amountRupees = 0;
  let currency = 'INR';
  let description = '';
  const txFields = {
    hostId: hostUser._id,
    purpose: payload.purpose,
    metadata: {},
  };

  if (payload.purpose === PAYMENT_PURPOSES.PLAN_SUBSCRIPTION) {
    const query = payload.planId
      ? { _id: payload.planId, isActive: true }
      : { planCode: payload.planCode?.toUpperCase(), isActive: true };
    const plan = await PremiumPlan.findOne(query);
    if (!plan) {
      throw new AppError('Active premium plan not found', 404, ERROR_CODES.NOT_FOUND);
    }
    amountRupees = Number(decimalToString(plan.price) || 0);
    if (amountRupees <= 0) {
      throw new AppError(
        'Free plans do not require Razorpay checkout. Use direct subscription instead.',
        400,
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    currency = plan.currency || 'INR';
    description = `KuriConnect ${plan.name} (${plan.billingCycle})`;
    txFields.planId = plan._id;
    txFields.metadata = { planCode: plan.planCode, planName: plan.name };
  } else if (payload.purpose === PAYMENT_PURPOSES.INSTALLMENT_PAYMENT) {
    const scheme = await Scheme.findOne({ _id: payload.schemeId, hostId: hostUser._id });
    if (!scheme) {
      throw new AppError('Scheme not found for this host', 404, ERROR_CODES.NOT_FOUND);
    }
    const member = await Member.findOne({
      _id: payload.memberId,
      schemeId: scheme._id,
      hostId: hostUser._id,
    });
    if (!member) {
      throw new AppError('Member not found in this scheme', 404, ERROR_CODES.NOT_FOUND);
    }
    const existingInst = await Installment.findOne({
      schemeId: scheme._id,
      memberId: member._id,
      cycleNumber: payload.cycleNumber,
    });
    if (existingInst?.paymentStatus === PAYMENT_STATUS.PAID) {
      throw new AppError(
        `Installment for ${member.memberNumber} Cycle #${payload.cycleNumber} is already paid`,
        409,
        ERROR_CODES.CONFLICT
      );
    }
    const amountDue = Number(decimalToString(scheme.installmentAmount) || 0);
    const alreadyPaid = existingInst ? Number(decimalToString(existingInst.amountPaid) || 0) : 0;
    amountRupees = Math.max(0, amountDue - alreadyPaid);
    if (amountRupees <= 0) {
      throw new AppError('No remaining balance due for this cycle', 400, ERROR_CODES.VALIDATION_ERROR);
    }
    description = `${scheme.schemeCode} Cycle #${payload.cycleNumber} (${member.memberNumber})`;
    txFields.schemeId = scheme._id;
    txFields.memberId = member._id;
    txFields.cycleNumber = payload.cycleNumber;
    txFields.metadata = {
      schemeCode: scheme.schemeCode,
      memberNumber: member.memberNumber,
      cycleNumber: payload.cycleNumber,
    };
  }

  const amountPaise = Math.round(amountRupees * 100);
  const receipt = `kc_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

  const order = await razorpay.orders.create({
    amount: amountPaise,
    currency,
    receipt,
    notes: {
      hostId: hostUser._id.toString(),
      purpose: payload.purpose,
      ...txFields.metadata,
    },
  });

  const tx = await PaymentTransaction.create({
    ...txFields,
    amount: toDecimal128(amountRupees),
    amountPaise,
    currency,
    receipt,
    razorpayOrderId: order.id,
    status: TRANSACTION_STATUS.CREATED,
  });

  return {
    keyId,
    orderId: order.id,
    amountPaise,
    amount: decimalToString(tx.amount),
    currency,
    receipt,
    transactionId: tx._id,
    purpose: tx.purpose,
    description,
    prefill: {
      name: hostUser.fullName,
      email: hostUser.email,
      contact: hostUser.phone,
    },
  };
}

export async function verifyAndFulfillRazorpayPayment(
  hostUser,
  { razorpayOrderId, razorpayPaymentId, razorpaySignature },
  req = null
) {
  const { keySecret } = getRazorpayConfig();

  const expectedSignature = computeRazorpaySignature(
    razorpayOrderId,
    razorpayPaymentId,
    keySecret
  );

  if (!timingSafeHexEquals(expectedSignature, razorpaySignature)) {
    throw new AppError(
      'Invalid Razorpay payment signature',
      400,
      ERROR_CODES.UNAUTHORIZED
    );
  }

  const existing = await PaymentTransaction.findOne({
    razorpayOrderId,
    hostId: hostUser._id,
  });
  if (!existing) {
    throw new AppError('Payment order not found for this host', 404, ERROR_CODES.NOT_FOUND);
  }

  if (existing.status === TRANSACTION_STATUS.PAID) {
    if (existing.razorpayPaymentId !== razorpayPaymentId) {
      throw new AppError(
        'Order was already settled by a different payment ID',
        409,
        ERROR_CODES.CONFLICT
      );
    }
    return { transaction: existing, idempotentReplay: true, fulfillment: null };
  }

  const now = new Date();
  const updated = await PaymentTransaction.findOneAndUpdate(
    { _id: existing._id, status: TRANSACTION_STATUS.CREATED },
    {
      $set: {
        status: TRANSACTION_STATUS.PAID,
        razorpayPaymentId,
        razorpaySignature,
        fulfilledAt: now,
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError('Payment order was already processed', 409, ERROR_CODES.CONFLICT);
  }

  const fulfillment = await fulfillTransaction(updated, hostUser._id, req);
  return { transaction: updated, idempotentReplay: false, fulfillment };
}

export async function handleRazorpayWebhook(rawBodyBuffer, signatureHeader) {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret) {
    throw new AppError(
      'RAZORPAY_WEBHOOK_SECRET is not configured',
      503,
      ERROR_CODES.INTERNAL_ERROR
    );
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBodyBuffer)
    .digest('hex');

  if (!timingSafeHexEquals(expected, signatureHeader)) {
    throw new AppError('Invalid Razorpay webhook signature', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const event = JSON.parse(rawBodyBuffer.toString('utf8'));
  const paymentEntity = event?.payload?.payment?.entity;
  const orderId = paymentEntity?.order_id;
  const paymentId = paymentEntity?.id;

  if (!orderId) {
    return { handled: false, event: event?.event || 'unknown' };
  }

  if (event.event === 'payment.captured') {
    const updated = await PaymentTransaction.findOneAndUpdate(
      { razorpayOrderId: orderId, status: TRANSACTION_STATUS.CREATED },
      {
        $set: {
          status: TRANSACTION_STATUS.PAID,
          razorpayPaymentId: paymentId,
          fulfilledAt: new Date(),
        },
      },
      { new: true }
    );
    if (updated) {
      await fulfillTransaction(updated, updated.hostId, null);
    }
    return { handled: true, status: 'PAID', orderId };
  }

  if (event.event === 'payment.failed') {
    await PaymentTransaction.findOneAndUpdate(
      { razorpayOrderId: orderId, status: TRANSACTION_STATUS.CREATED },
      {
        $set: {
          status: TRANSACTION_STATUS.FAILED,
          razorpayPaymentId: paymentId || null,
          failureReason: paymentEntity?.error_description || 'Payment failed at gateway',
        },
      }
    );
    return { handled: true, status: 'FAILED', orderId };
  }

  return { handled: false, event: event.event };
}

export async function listHostPayments(hostId) {
  return PaymentTransaction.find({ hostId })
    .populate('planId', 'planCode name billingCycle')
    .populate('schemeId', 'schemeCode title')
    .populate('memberId', 'memberNumber fullName')
    .sort({ createdAt: -1 })
    .limit(100);
}

export async function listAllPaymentsAdmin() {
  return PaymentTransaction.find({})
    .populate('hostId', 'fullName email hostProfile')
    .populate('planId', 'planCode name billingCycle')
    .populate('schemeId', 'schemeCode title')
    .sort({ createdAt: -1 })
    .limit(150);
}

export async function updatePaymentAdmin(paymentId, payload, adminUser, req = null) {
  const tx = await PaymentTransaction.findById(paymentId);
  if (!tx) {
    throw new AppError('Payment transaction not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const previousStatus = tx.status;
  if (payload.status !== undefined) {
    tx.status = payload.status;
  }
  if (payload.razorpayPaymentId !== undefined) {
    const trimmed = payload.razorpayPaymentId.trim();
    tx.razorpayPaymentId = trimmed || null;
  }
  if (payload.failureReason !== undefined) {
    tx.failureReason = payload.failureReason.trim();
  }
  if (payload.adminNote !== undefined) {
    tx.metadata = {
      ...(tx.metadata || {}),
      adminNote: payload.adminNote.trim(),
      updatedBy: adminUser?._id?.toString() || 'admin',
      updatedAt: new Date().toISOString(),
    };
  }

  if (
    tx.status === TRANSACTION_STATUS.PAID &&
    previousStatus !== TRANSACTION_STATUS.PAID &&
    !tx.fulfilledAt
  ) {
    tx.fulfilledAt = new Date();
  }

  await tx.save();

  if (tx.status === TRANSACTION_STATUS.PAID && previousStatus !== TRANSACTION_STATUS.PAID) {
    await fulfillTransaction(tx, tx.hostId, req);
  }

  return PaymentTransaction.findById(tx._id)
    .populate('hostId', 'fullName email hostProfile')
    .populate('planId', 'planCode name billingCycle')
    .populate('schemeId', 'schemeCode title');
}

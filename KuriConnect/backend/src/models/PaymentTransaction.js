import mongoose from 'mongoose';
import { PAYMENT_PURPOSES, TRANSACTION_STATUS } from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const paymentTransactionSchema = new mongoose.Schema(
  {
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: Object.values(PAYMENT_PURPOSES),
      required: true,
      index: true,
    },
    gateway: {
      type: String,
      default: 'RAZORPAY',
    },
    status: {
      type: String,
      enum: Object.values(TRANSACTION_STATUS),
      default: TRANSACTION_STATUS.CREATED,
      index: true,
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
    },
    currency: {
      type: String,
      uppercase: true,
      default: 'INR',
    },
    receipt: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
      default: null,
    },
    razorpaySignature: {
      type: String,
      trim: true,
      default: null,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PremiumPlan',
      default: null,
    },
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      default: null,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      default: null,
    },
    cycleNumber: {
      type: Number,
      default: null,
    },
    fulfilledAt: { type: Date, default: null },
    failureReason: { type: String, trim: true, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    collection: 'payment_transactions',
    toJSON: {
      transform(_doc, ret) {
        return serializeDecimalFields(ret, ['amount']);
      },
    },
  }
);

paymentTransactionSchema.index({ hostId: 1, createdAt: -1 });
paymentTransactionSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayPaymentId: { $type: 'string' } },
  }
);

export const PaymentTransaction = mongoose.model(
  'PaymentTransaction',
  paymentTransactionSchema
);

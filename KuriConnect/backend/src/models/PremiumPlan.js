import mongoose from 'mongoose';
import { BILLING_CYCLES } from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const premiumPlanSchema = new mongoose.Schema(
  {
    planCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      default: '0.00',
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: 'INR',
    },
    billingCycle: {
      type: String,
      enum: Object.values(BILLING_CYCLES),
      default: BILLING_CYCLES.MONTHLY,
    },
    maxActiveSchemes: {
      type: Number,
      required: true,
      default: 5,
    },
    maxMembersPerScheme: {
      type: Number,
      required: true,
      default: 50,
    },
    luckyDrawEnabled: {
      type: Boolean,
      default: true,
    },
    pdfReportsEnabled: {
      type: Boolean,
      default: true,
    },
    features: {
      type: [String],
      default: [],
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'premium_plans',
    toJSON: {
      transform(_doc, ret) {
        return serializeDecimalFields(ret, ['price']);
      },
    },
  }
);

export const PremiumPlan = mongoose.model('PremiumPlan', premiumPlanSchema);

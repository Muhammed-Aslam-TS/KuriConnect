import mongoose from 'mongoose';
import {
  AUCTION_TIEBREAK_MODES,
  COMPLIANCE_STATUS,
  PRIZE_FORMULAS,
  SCHEME_MODES,
  SCHEME_STATUS,
} from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const schemeRulesSchema = new mongoose.Schema(
  {
    allowDuplicateWinners: { type: Boolean, default: false },
    minPaidInstallmentsForEligibility: { type: Number, min: 0, default: 1 },
    requireZeroArrears: { type: Boolean, default: true },
    graceCycles: { type: Number, min: 0, default: 0 },
    prizeCalculationFormula: {
      type: String,
      enum: Object.values(PRIZE_FORMULAS),
      default: PRIZE_FORMULAS.FIXED_POOL,
    },
    minAuctionDiscountPercent: {
      type: mongoose.Schema.Types.Decimal128,
      default: '5.00',
    },
    maxAuctionDiscountPercent: {
      type: mongoose.Schema.Types.Decimal128,
      default: '30.00',
    },
    auctionTieBreakMode: {
      type: String,
      enum: Object.values(AUCTION_TIEBREAK_MODES),
      default: AUCTION_TIEBREAK_MODES.EARLIEST_BID,
    },
    agreementTemplateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SchemeTemplate',
    },
    agreementVersion: {
      type: String,
      trim: true,
      default: '1.0.0',
    },
    agreementTextSnapshot: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const schemeSchema = new mongoose.Schema(
  {
    schemeCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    mode: {
      type: String,
      enum: Object.values(SCHEME_MODES),
      required: true,
    },
    jurisdiction: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    totalValue: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    memberCapacity: {
      type: Number,
      required: true,
      min: 2,
    },
    totalCycles: {
      type: Number,
      required: true,
      min: 1,
    },
    currentCycle: {
      type: Number,
      default: 1,
      min: 1,
    },
    installmentAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    commissionPercent: {
      type: mongoose.Schema.Types.Decimal128,
      default: '0.00',
    },
    serviceCharge: {
      type: mongoose.Schema.Types.Decimal128,
      default: '0.00',
    },
    paymentDueDayOfMonth: {
      type: Number,
      min: 1,
      max: 31,
      default: 10,
    },
    rules: {
      type: schemeRulesSchema,
      default: () => ({}),
    },
    complianceStatus: {
      type: String,
      enum: Object.values(COMPLIANCE_STATUS),
      default: COMPLIANCE_STATUS.DRAFT,
      index: true,
    },
    liveOperationsEnabled: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: Object.values(SCHEME_STATUS),
      default: SCHEME_STATUS.DRAFT,
    },
    startDate: { type: Date },
  },
  {
    timestamps: true,
    collection: 'schemes',
    toJSON: {
      transform(_doc, ret) {
        serializeDecimalFields(ret, [
          'totalValue',
          'installmentAmount',
          'commissionPercent',
          'serviceCharge',
        ]);
        if (ret.rules) {
          serializeDecimalFields(ret.rules, [
            'minAuctionDiscountPercent',
            'maxAuctionDiscountPercent',
          ]);
        }
        return ret;
      },
    },
  }
);

schemeSchema.index({ hostId: 1, status: 1 });
schemeSchema.index({ jurisdiction: 1, mode: 1 });

/**
 * Compliance Gate Invariant:
 * Live operations (draws / auctions) cannot be enabled unless complianceStatus is APPROVED
 * and scheme status is ACTIVE.
 */
schemeSchema.pre('validate', function enforceComplianceGate(next) {
  if (this.liveOperationsEnabled) {
    if (this.complianceStatus !== COMPLIANCE_STATUS.APPROVED) {
      return next(
        new Error(
          'COMPLIANCE_GATE_BLOCKED: liveOperationsEnabled cannot be true unless complianceStatus is APPROVED'
        )
      );
    }
    if (this.status !== SCHEME_STATUS.ACTIVE) {
      return next(
        new Error(
          'COMPLIANCE_GATE_BLOCKED: liveOperationsEnabled cannot be true unless scheme status is ACTIVE'
        )
      );
    }
  }
  if (this.currentCycle > this.totalCycles) {
    return next(new Error('currentCycle cannot exceed totalCycles'));
  }
  return next();
});

export const Scheme = mongoose.model('Scheme', schemeSchema);

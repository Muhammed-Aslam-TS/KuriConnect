import mongoose from 'mongoose';
import {
  AUCTION_TIEBREAK_MODES,
  PRIZE_FORMULAS,
  SCHEME_MODES,
} from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const schemeTemplateSchema = new mongoose.Schema(
  {
    templateCode: {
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
    version: {
      type: String,
      required: true,
      trim: true,
      default: '1.0.0',
    },
    supportedModes: {
      type: [String],
      enum: Object.values(SCHEME_MODES),
      required: true,
    },
    agreementSummary: {
      type: String,
      required: true,
      trim: true,
    },
    defaultRules: {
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
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'scheme_templates',
    toJSON: {
      transform(_doc, ret) {
        if (ret.defaultRules) {
          serializeDecimalFields(ret.defaultRules, [
            'minAuctionDiscountPercent',
            'maxAuctionDiscountPercent',
          ]);
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const SchemeTemplate = mongoose.model('SchemeTemplate', schemeTemplateSchema);

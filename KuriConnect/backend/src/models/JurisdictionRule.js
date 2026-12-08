import mongoose from 'mongoose';
import { SCHEME_MODES } from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const jurisdictionRuleSchema = new mongoose.Schema(
  {
    jurisdictionCode: {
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
    permittedModes: {
      type: [String],
      enum: Object.values(SCHEME_MODES),
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one scheme mode must be configured',
      },
    },
    requiresGovernmentPermit: {
      type: Boolean,
      default: true,
    },
    requiresSecurityDeposit: {
      type: Boolean,
      default: true,
    },
    maxCommissionPercent: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    regulatoryNotes: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'jurisdiction_rules',
    toJSON: {
      transform(_doc, ret) {
        return serializeDecimalFields(ret, ['maxCommissionPercent']);
      },
    },
  }
);

export const JurisdictionRule = mongoose.model('JurisdictionRule', jurisdictionRuleSchema);

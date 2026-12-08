import mongoose from 'mongoose';
import { MEMBER_STATUS } from '../config/constants.js';

const memberSchema = new mongoose.Schema(
  {
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
      index: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    memberNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    kycReference: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(MEMBER_STATUS),
      default: MEMBER_STATUS.ACTIVE,
    },
    manualDrawExclusion: {
      excluded: { type: Boolean, default: false },
      reason: { type: String, trim: true, default: '' },
    },
    hasWon: {
      type: Boolean,
      default: false,
    },
    wonCycle: {
      type: Number,
      default: null,
    },
    wonSessionId: {
      type: String,
      default: null,
    },
    wonSource: {
      type: String,
      enum: ['DRAW', 'AUCTION', null],
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'members',
  }
);

memberSchema.index({ schemeId: 1, memberNumber: 1 }, { unique: true });
memberSchema.index({ schemeId: 1, hasWon: 1, status: 1 });

export const Member = mongoose.model('Member', memberSchema);

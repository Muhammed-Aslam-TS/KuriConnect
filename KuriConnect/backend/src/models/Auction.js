import mongoose from 'mongoose';
import { AUCTION_STATUS } from '../config/constants.js';
import { serializeDecimalFields } from '../utils/decimal.js';

const auctionBidSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    memberNumber: { type: String, required: true, trim: true },
    bidDiscountAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    bidDiscountPercent: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const auctionSchema = new mongoose.Schema(
  {
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    cycleNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: Object.values(AUCTION_STATUS),
      default: AUCTION_STATUS.OPEN,
    },
    bids: {
      type: [auctionBidSchema],
      default: [],
    },
    winner: {
      memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
      memberNumber: { type: String },
      fullName: { type: String },
      winningDiscountAmount: { type: mongoose.Schema.Types.Decimal128 },
      prizeAmount: { type: mongoose.Schema.Types.Decimal128 },
      hostCommissionAmount: { type: mongoose.Schema.Types.Decimal128 },
      dividendPerMember: { type: mongoose.Schema.Types.Decimal128 },
    },
    finalizedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'auctions',
    toJSON: {
      transform(_doc, ret) {
        if (Array.isArray(ret.bids)) {
          ret.bids = ret.bids.map((b) =>
            serializeDecimalFields({ ...b }, ['bidDiscountAmount', 'bidDiscountPercent'])
          );
        }
        if (ret.winner) {
          serializeDecimalFields(ret.winner, [
            'winningDiscountAmount',
            'prizeAmount',
            'hostCommissionAmount',
            'dividendPerMember',
          ]);
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

auctionSchema.index(
  { schemeId: 1, cycleNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [AUCTION_STATUS.OPEN, AUCTION_STATUS.FINALIZED] },
    },
  }
);

export const Auction = mongoose.model('Auction', auctionSchema);

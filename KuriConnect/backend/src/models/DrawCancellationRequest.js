import mongoose from 'mongoose';
import { CANCELLATION_REASON_CODES, CANCELLATION_STATUS } from '../config/constants.js';

const drawCancellationRequestSchema = new mongoose.Schema(
  {
    drawSessionId: {
      type: String,
      required: true,
      trim: true,
    },
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
      index: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reasonCode: {
      type: String,
      enum: Object.values(CANCELLATION_REASON_CODES),
      required: true,
    },
    reasonDetails: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
    },
    evidenceUrls: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(CANCELLATION_STATUS),
      default: CANCELLATION_STATUS.PENDING_SUPER_ADMIN,
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewNotes: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'draw_cancellation_requests',
  }
);

drawCancellationRequestSchema.index({ status: 1, createdAt: -1 });
drawCancellationRequestSchema.index({ drawSessionId: 1, createdAt: -1 });
drawCancellationRequestSchema.index(
  { drawSessionId: 1 },
  {
    name: 'uniq_pending_cancel_per_session',
    unique: true,
    partialFilterExpression: { status: CANCELLATION_STATUS.PENDING_SUPER_ADMIN },
  }
);

export const DrawCancellationRequest = mongoose.model(
  'DrawCancellationRequest',
  drawCancellationRequestSchema
);

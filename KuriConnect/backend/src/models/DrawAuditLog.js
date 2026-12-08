import mongoose from 'mongoose';
import { DRAW_AUDIT_EVENTS } from '../config/constants.js';

const drawAuditLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: Object.values(DRAW_AUDIT_EVENTS),
      required: true,
      index: true,
    },
    drawSessionId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scheme',
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorRole: {
      type: String,
      required: true,
    },
    ipAddress: { type: String, default: null },
    userAgent: { type: String, default: null },
    payloadSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    previousLogHash: {
      type: String,
      required: true,
    },
    eventHash: {
      type: String,
      required: true,
      unique: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'draw_audit_logs',
  }
);

drawAuditLogSchema.index({ schemeId: 1, createdAt: -1 });
drawAuditLogSchema.index({ drawSessionId: 1, createdAt: 1 });

function rejectAuditMutation() {
  throw new Error('IMMUTABLE_RECORD: draw_audit_logs is append-only; updates and deletes are prohibited');
}

for (const hook of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
]) {
  drawAuditLogSchema.pre(hook, rejectAuditMutation);
}

drawAuditLogSchema.pre('save', function rejectExistingOverwrite(next) {
  if (!this.isNew) {
    return next(new Error('IMMUTABLE_RECORD: draw_audit_logs entries cannot be overwritten'));
  }
  return next();
});

export const DrawAuditLog = mongoose.model('DrawAuditLog', drawAuditLogSchema);

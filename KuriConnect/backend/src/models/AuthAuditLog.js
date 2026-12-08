import mongoose from 'mongoose';
import { AUTH_AUDIT_EVENTS } from '../config/constants.js';

const authAuditLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: Object.values(AUTH_AUDIT_EVENTS),
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    email: { type: String, lowercase: true, trim: true },
    role: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'auth_audit_logs',
  }
);

function rejectMutation() {
  throw new Error('auth_audit_logs is append-only; updates and deletes are prohibited');
}

for (const hook of ['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  authAuditLogSchema.pre(hook, rejectMutation);
}

export const AuthAuditLog = mongoose.model('AuthAuditLog', authAuditLogSchema);

import mongoose from 'mongoose';
import { COMPLIANCE_DECISIONS } from '../config/constants.js';

const complianceCheckSchema = new mongoose.Schema(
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
    jurisdiction: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    legalPermitNumber: {
      type: String,
      trim: true,
      default: '',
    },
    documentUrls: {
      type: [String],
      default: [],
    },
    checklist: {
      hostKycVerified: { type: Boolean, default: false },
      schemeAgreementSigned: { type: Boolean, default: false },
      jurisdictionDrawPermitted: { type: Boolean, default: false },
      escrowOrSecurityDepositVerified: { type: Boolean, default: false },
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    decision: {
      type: String,
      enum: Object.values(COMPLIANCE_DECISIONS),
      default: COMPLIANCE_DECISIONS.PENDING,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'compliance_checks',
  }
);

complianceCheckSchema.index({ schemeId: 1, createdAt: -1 });
complianceCheckSchema.index({ hostId: 1, decision: 1 });

complianceCheckSchema.pre('validate', function enforceApprovalChecklist(next) {
  if (this.decision === COMPLIANCE_DECISIONS.APPROVED) {
    const c = this.checklist || {};
    if (
      !c.hostKycVerified ||
      !c.schemeAgreementSigned ||
      !c.jurisdictionDrawPermitted ||
      !c.escrowOrSecurityDepositVerified
    ) {
      return next(
        new Error(
          'COMPLIANCE_GATE_BLOCKED: All four compliance checklist items must be true to approve'
        )
      );
    }
    if (!this.reviewedBy) {
      return next(new Error('Super Admin reviewer ID is required when approving compliance'));
    }
  }
  return next();
});

export const ComplianceCheck = mongoose.model('ComplianceCheck', complianceCheckSchema);

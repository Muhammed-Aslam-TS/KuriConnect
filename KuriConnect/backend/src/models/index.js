import { Auction } from './Auction.js';
import { AuthAuditLog } from './AuthAuditLog.js';
import { ComplianceCheck } from './ComplianceCheck.js';
import { DrawAuditLog } from './DrawAuditLog.js';
import { DrawCancellationRequest } from './DrawCancellationRequest.js';
import { DrawSession } from './DrawSession.js';
import { Installment } from './Installment.js';
import { JurisdictionRule } from './JurisdictionRule.js';
import { Member } from './Member.js';
import { PaymentTransaction } from './PaymentTransaction.js';
import { PremiumPlan } from './PremiumPlan.js';
import { RefreshToken } from './RefreshToken.js';
import { Scheme } from './Scheme.js';
import { SchemeTemplate } from './SchemeTemplate.js';
import { User } from './User.js';

export {
  Auction,
  AuthAuditLog,
  ComplianceCheck,
  DrawAuditLog,
  DrawCancellationRequest,
  DrawSession,
  Installment,
  JurisdictionRule,
  Member,
  PaymentTransaction,
  PremiumPlan,
  RefreshToken,
  Scheme,
  SchemeTemplate,
  User,
};

export const ALL_MODELS = [
  User,
  RefreshToken,
  AuthAuditLog,
  JurisdictionRule,
  SchemeTemplate,
  Scheme,
  ComplianceCheck,
  Member,
  Installment,
  Auction,
  DrawSession,
  DrawAuditLog,
  DrawCancellationRequest,
  PremiumPlan,
  PaymentTransaction,
];

/**
 * Ensures all Mongoose schema indexes (including partial unique indexes) exist in MongoDB.
 */
export async function ensureAllIndexes() {
  for (const model of ALL_MODELS) {
    await model.createIndexes();
  }
}

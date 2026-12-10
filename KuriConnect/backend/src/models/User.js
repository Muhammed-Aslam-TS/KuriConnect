import mongoose from 'mongoose';
import {
  KYC_STATUS,
  ROLES,
  THEME_PREFERENCES,
  USER_STATUS,
} from '../config/constants.js';

const hostProfileSchema = new mongoose.Schema(
  {
    businessName: { type: String, trim: true },
    licenseNumber: { type: String, trim: true },
    jurisdiction: { type: String, trim: true, uppercase: true },
    kycStatus: {
      type: String,
      enum: Object.values(KYC_STATUS),
      default: KYC_STATUS.PENDING,
    },
    kycNotes: { type: String, trim: true },
    verifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const hostSubscriptionSchema = new mongoose.Schema(
  {
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'PremiumPlan' },
    planCode: { type: String, trim: true, uppercase: true },
    planName: { type: String, trim: true },
    billingCycle: { type: String, trim: true, uppercase: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED'],
      default: 'ACTIVE',
    },
    subscribedAt: { type: Date },
    expiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(USER_STATUS),
      default: USER_STATUS.PENDING_APPROVAL,
    },
    hostProfile: {
      type: hostProfileSchema,
      default: undefined,
    },
    subscription: {
      type: hostSubscriptionSchema,
      default: undefined,
    },
    themePreference: {
      type: String,
      enum: Object.values(THEME_PREFERENCES),
      default: THEME_PREFERENCES.LIGHT,
    },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ 'hostProfile.kycStatus': 1 });

export const User = mongoose.model('User', userSchema);

import bcrypt from 'bcryptjs';
import {
  AUTH_AUDIT_EVENTS,
  ERROR_CODES,
  KYC_STATUS,
  ROLES,
  USER_STATUS,
} from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { PremiumPlan } from '../models/PremiumPlan.js';
import { User } from '../models/User.js';
import { sha256Hex } from '../utils/crypto.js';
import { recordAuthAudit } from './auditService.js';
import { computePlanExpiry } from './planService.js';
import {
  issueRefreshToken,
  revokeAllUserTokens,
  revokeTokenFamily,
  signAccessToken,
} from './tokenService.js';

/**
 * Registers a new Chitty Host account immediately in ACTIVE & VERIFIED state (no admin approval needed).
 */
export async function registerChittyHost(payload, req = null) {
  const env = getEnv();

  const existing = await User.findOne({
    $or: [{ email: payload.email.toLowerCase() }, { phone: payload.phone }],
  });
  if (existing) {
    throw new AppError(
      'An account with this email or phone already exists',
      409,
      ERROR_CODES.CONFLICT
    );
  }

  const passwordHash = await bcrypt.hash(payload.password, env.BCRYPT_ROUNDS);
  const starterPlan = await PremiumPlan.findOne({ isActive: true }).sort({ price: 1, createdAt: 1 });
  const now = new Date();

  const host = await User.create({
    email: payload.email.toLowerCase(),
    phone: payload.phone,
    passwordHash,
    role: ROLES.CHITTY_HOST,
    fullName: payload.fullName,
    status: USER_STATUS.ACTIVE,
    hostProfile: {
      businessName: payload.businessName,
      licenseNumber: payload.licenseNumber || '',
      jurisdiction: payload.jurisdiction,
      kycStatus: KYC_STATUS.VERIFIED,
      verifiedAt: now,
    },
    ...(starterPlan
      ? {
          subscription: {
            planId: starterPlan._id,
            planCode: starterPlan.planCode,
            planName: starterPlan.name,
            billingCycle: starterPlan.billingCycle,
            status: 'ACTIVE',
            subscribedAt: now,
            expiresAt: computePlanExpiry(starterPlan.billingCycle, now),
          },
        }
      : {}),
  });

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.HOST_REGISTERED,
    actorId: host._id,
    targetUserId: host._id,
    email: host.email,
    role: host.role,
    req,
    metadata: {
      businessName: payload.businessName,
      jurisdiction: payload.jurisdiction,
    },
  });

  return host.toJSON();
}

/**
 * Authenticates a Super Admin or approved Chitty Host and issues access + rotating refresh tokens.
 */
export async function loginUser({ email, password }, req = null) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    await recordAuthAudit({
      eventType: AUTH_AUDIT_EVENTS.LOGIN_FAILED,
      email: normalizedEmail,
      req,
      metadata: { reason: 'USER_NOT_FOUND' },
    });
    throw new AppError('Invalid email or password', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    await recordAuthAudit({
      eventType: AUTH_AUDIT_EVENTS.LOGIN_FAILED,
      targetUserId: user._id,
      email: user.email,
      role: user.role,
      req,
      metadata: { reason: 'INVALID_PASSWORD' },
    });
    throw new AppError('Invalid email or password', 401, ERROR_CODES.UNAUTHORIZED);
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    await recordAuthAudit({
      eventType: AUTH_AUDIT_EVENTS.LOGIN_FAILED,
      targetUserId: user._id,
      email: user.email,
      role: user.role,
      req,
      metadata: { reason: `ACCOUNT_${user.status}` },
    });
    throw new AppError(
      `Account is ${user.status.toLowerCase()}. Please contact Super Admin.`,
      403,
      ERROR_CODES.FORBIDDEN
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);
  const { rawToken: refreshToken, expiresAt } = await issueRefreshToken({ user, req });

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.LOGIN_SUCCESS,
    actorId: user._id,
    targetUserId: user._id,
    email: user.email,
    role: user.role,
    req,
  });

  return {
    user: user.toJSON(),
    tokens: {
      accessToken,
      refreshToken,
      refreshTokenExpiresAt: expiresAt,
      tokenType: 'Bearer',
    },
  };
}

/**
 * Rotates a valid refresh token and detects token reuse attacks.
 */
export async function rotateRefreshToken(rawRefreshToken, req = null) {
  const tokenHash = sha256Hex(rawRefreshToken);

  const existing = await RefreshToken.findOne({ tokenHash });
  if (!existing) {
    throw new AppError('Invalid refresh token', 401, ERROR_CODES.UNAUTHORIZED);
  }

  if (existing.isRevoked) {
    // Reuse of a previously rotated/revoked refresh token -> compromise indicator
    await revokeTokenFamily(existing.familyId, 'TOKEN_REUSE_DETECTED');
    await recordAuthAudit({
      eventType: AUTH_AUDIT_EVENTS.TOKEN_REUSE_DETECTED,
      targetUserId: existing.userId,
      req,
      metadata: { familyId: existing.familyId },
    });
    throw new AppError(
      'Refresh token reuse detected. All sessions in this family have been revoked.',
      401,
      ERROR_CODES.UNAUTHORIZED
    );
  }

  if (existing.expiresAt <= new Date()) {
    throw new AppError('Refresh token has expired', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const user = await User.findById(existing.userId);
  if (!user || user.status !== USER_STATUS.ACTIVE) {
    await revokeTokenFamily(existing.familyId, 'ACCOUNT_INACTIVE');
    throw new AppError('Account is inactive or not found', 403, ERROR_CODES.FORBIDDEN);
  }

  const { rawToken: nextRawToken, tokenHash: nextHash, expiresAt } = await issueRefreshToken({
    user,
    familyId: existing.familyId,
    req,
  });

  // Atomically mark old token revoked only if still unrevoked
  const revokedOld = await RefreshToken.findOneAndUpdate(
    { _id: existing._id, isRevoked: false },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: 'ROTATED',
        replacedByHash: nextHash,
      },
    }
  );

  if (!revokedOld) {
    await revokeTokenFamily(existing.familyId, 'CONCURRENT_REFRESH_RACE');
    throw new AppError('Refresh token was already consumed', 401, ERROR_CODES.UNAUTHORIZED);
  }

  const accessToken = signAccessToken(user);

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.TOKEN_REFRESHED,
    actorId: user._id,
    targetUserId: user._id,
    email: user.email,
    role: user.role,
    req,
  });

  return {
    user: user.toJSON(),
    tokens: {
      accessToken,
      refreshToken: nextRawToken,
      refreshTokenExpiresAt: expiresAt,
      tokenType: 'Bearer',
    },
  };
}

export async function logoutSession({ userId, rawRefreshToken, logoutAll = false }, req = null) {
  if (logoutAll) {
    await revokeAllUserTokens(userId, 'USER_LOGOUT_ALL');
  } else if (rawRefreshToken) {
    const tokenHash = sha256Hex(rawRefreshToken);
    await RefreshToken.findOneAndUpdate(
      { tokenHash, userId, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: 'USER_LOGOUT',
        },
      }
    );
  }

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.LOGOUT,
    actorId: userId,
    targetUserId: userId,
    req,
    metadata: { logoutAll },
  });
}

export async function updateThemePreference(userId, themePreference) {
  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { themePreference } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('User not found', 404, ERROR_CODES.NOT_FOUND);
  }
  return updated.toJSON();
}

export async function changePassword(userId, { currentPassword, newPassword }, req = null) {
  const env = getEnv();
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 401, ERROR_CODES.UNAUTHORIZED);
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
  await user.save();

  await revokeAllUserTokens(user._id, 'PASSWORD_CHANGED');

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.PASSWORD_CHANGED,
    actorId: user._id,
    targetUserId: user._id,
    email: user.email,
    role: user.role,
    req,
  });
}

export async function listHosts({ status, kycStatus } = {}) {
  const filter = { role: ROLES.CHITTY_HOST };
  if (status) filter.status = status;
  if (kycStatus) filter['hostProfile.kycStatus'] = kycStatus;

  return User.find(filter).sort({ createdAt: -1 });
}

/**
 * Super Admin governance action to approve, verify KYC, or suspend a Chitty Host.
 */
export async function updateHostGovernanceStatus(
  { hostId, status, kycStatus, kycNotes },
  adminUser,
  req = null
) {
  const host = await User.findOne({ _id: hostId, role: ROLES.CHITTY_HOST });
  if (!host) {
    throw new AppError('Chitty Host account not found', 404, ERROR_CODES.NOT_FOUND);
  }

  if (status) {
    host.status = status;
  }

  if (kycStatus) {
    host.hostProfile = host.hostProfile || {};
    host.hostProfile.kycStatus = kycStatus;
    if (kycStatus === KYC_STATUS.VERIFIED) {
      host.hostProfile.verifiedAt = new Date();
      host.hostProfile.verifiedBy = adminUser._id;
    }
  }

  if (kycNotes !== undefined) {
    host.hostProfile = host.hostProfile || {};
    host.hostProfile.kycNotes = kycNotes;
  }

  await host.save();

  if (host.status === USER_STATUS.SUSPENDED) {
    await revokeAllUserTokens(host._id, 'HOST_SUSPENDED');
  }

  await recordAuthAudit({
    eventType: AUTH_AUDIT_EVENTS.HOST_STATUS_UPDATED,
    actorId: adminUser._id,
    targetUserId: host._id,
    email: host.email,
    role: host.role,
    req,
    metadata: { status: host.status, kycStatus: host.hostProfile?.kycStatus, kycNotes },
  });

  return host.toJSON();
}

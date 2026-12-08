import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { generateOpaqueToken, generateTokenFamilyId, sha256Hex } from '../utils/crypto.js';

/**
 * Issues a signed short-lived JWT access token.
 */
export function signAccessToken(user) {
  const env = getEnv();
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      issuer: 'kuriconnect-api',
      audience: 'kuriconnect-clients',
    }
  );
}

export function verifyAccessToken(token) {
  const env = getEnv();
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'kuriconnect-api',
    audience: 'kuriconnect-clients',
  });
}

/**
 * Creates a rotating opaque refresh token persisted as a SHA-256 hash.
 */
export async function issueRefreshToken({ user, familyId = null, req = null }) {
  const env = getEnv();
  const rawToken = generateOpaqueToken(48);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    familyId: familyId || generateTokenFamilyId(),
    expiresAt,
    ipAddress: req?.ip || null,
    userAgent: req?.headers?.['user-agent'] || null,
  });

  return { rawToken, tokenHash, expiresAt };
}

export async function revokeTokenFamily(familyId, reason = 'SECURITY_REVOCATION') {
  await RefreshToken.updateMany(
    { familyId, isRevoked: false },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    }
  );
}

export async function revokeAllUserTokens(userId, reason = 'USER_LOGOUT_ALL') {
  await RefreshToken.updateMany(
    { userId, isRevoked: false },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: reason,
      },
    }
  );
}

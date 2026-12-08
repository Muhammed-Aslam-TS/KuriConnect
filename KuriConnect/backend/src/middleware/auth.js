import { ERROR_CODES, KYC_STATUS, ROLES, USER_STATUS } from '../config/constants.js';
import { User } from '../models/User.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { AppError } from './errorHandler.js';

/**
 * Verifies the Bearer JWT access token and ensures the account remains ACTIVE.
 */
export async function authenticateJWT(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(
        new AppError('Authorization Bearer token is required', 401, ERROR_CODES.UNAUTHORIZED)
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Access token is empty', 401, ERROR_CODES.UNAUTHORIZED));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new AppError('Invalid or expired access token', 401, ERROR_CODES.UNAUTHORIZED));
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user) {
      return next(new AppError('Account no longer exists', 401, ERROR_CODES.UNAUTHORIZED));
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      return next(
        new AppError(
          `Account is ${user.status.toLowerCase()}. Access denied.`,
          403,
          ERROR_CODES.FORBIDDEN
        )
      );
    }

    req.user = user;
    req.auth = payload;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restricts route access to specified RBAC roles (SUPER_ADMIN / CHITTY_HOST).
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, ERROR_CODES.UNAUTHORIZED));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          'You do not have permission to perform this action',
          403,
          ERROR_CODES.FORBIDDEN
        )
      );
    }
    return next();
  };
}

/**
 * Ensures Chitty Host accounts have verified KYC before operating schemes or draws.
 */
export function requireVerifiedHost(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, ERROR_CODES.UNAUTHORIZED));
  }
  if (req.user.role === ROLES.CHITTY_HOST) {
    if (req.user.hostProfile?.kycStatus !== KYC_STATUS.VERIFIED) {
      return next(
        new AppError(
          'Host KYC verification is required before operating live schemes',
          403,
          ERROR_CODES.COMPLIANCE_GATE_BLOCKED
        )
      );
    }
  }
  return next();
}

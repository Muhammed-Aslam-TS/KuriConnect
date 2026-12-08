import crypto from 'node:crypto';

/**
 * Generates a cryptographically secure random opaque token string.
 */
export function generateOpaqueToken(bytes = 48) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Computes a deterministic SHA-256 hex digest (used for refresh token storage & audit chains).
 */
export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

/**
 * Generates a unique token family ID for refresh token rotation tracking.
 */
export function generateTokenFamilyId() {
  return crypto.randomUUID();
}

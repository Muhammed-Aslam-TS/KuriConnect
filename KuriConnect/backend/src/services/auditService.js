import { AuthAuditLog } from '../models/AuthAuditLog.js';

/**
 * Records an immutable authentication or RBAC governance event.
 */
export async function recordAuthAudit({
  eventType,
  actorId = null,
  targetUserId = null,
  email = null,
  role = null,
  req = null,
  metadata = {},
}) {
  try {
    await AuthAuditLog.create({
      eventType,
      actorId,
      targetUserId,
      email,
      role,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || null,
      userAgent: req?.headers?.['user-agent'] || null,
      metadata,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuthAuditError]', err.message);
    }
  }
}

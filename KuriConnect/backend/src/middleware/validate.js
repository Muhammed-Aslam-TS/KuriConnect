import { ERROR_CODES } from '../config/constants.js';
import { AppError } from './errorHandler.js';

/**
 * Validates `req.body`, `req.query`, and `req.params` using Zod schemas.
 */
export function validateRequest({ body, query, params } = {}) {
  return (req, _res, next) => {
    const issues = [];

    if (body) {
      const parsed = body.safeParse(req.body);
      if (!parsed.success) {
        issues.push(...formatIssues('body', parsed.error.issues));
      } else {
        req.body = parsed.data;
      }
    }

    if (query) {
      const parsed = query.safeParse(req.query);
      if (!parsed.success) {
        issues.push(...formatIssues('query', parsed.error.issues));
      } else {
        req.validatedQuery = parsed.data;
      }
    }

    if (params) {
      const parsed = params.safeParse(req.params);
      if (!parsed.success) {
        issues.push(...formatIssues('params', parsed.error.issues));
      } else {
        req.params = parsed.data;
      }
    }

    if (issues.length > 0) {
      return next(
        new AppError('Validation failed', 400, ERROR_CODES.VALIDATION_ERROR, issues)
      );
    }

    return next();
  };
}

function formatIssues(location, zodIssues) {
  return zodIssues.map((issue) => ({
    location,
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

const BLOCKED_PROPS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [key, nested] of Object.entries(value)) {
      if (BLOCKED_PROPS.has(key) || key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeValue(nested);
    }
    return clean;
  }
  return value;
}

function sanitizeObjectInPlace(target) {
  if (!target || typeof target !== 'object') return;
  for (const key of Object.keys(target)) {
    if (BLOCKED_PROPS.has(key) || key.startsWith('$') || key.includes('.')) {
      delete target[key];
    } else {
      target[key] = sanitizeValue(target[key]);
    }
  }
}

/**
 * Strips MongoDB operator keys (`$...`, `.`) and prototype-pollution keys from inputs.
 */
export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeObjectInPlace(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeObjectInPlace(req.query);
  }
  next();
}

import mongoose from 'mongoose';

/**
 * Converts numeric or string currency inputs into Mongoose Decimal128.
 */
export function toDecimal128(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof mongoose.Types.Decimal128) return value;
  const normalized = typeof value === 'number' ? value.toFixed(2) : String(value).trim();
  return mongoose.Types.Decimal128.fromString(normalized);
}

/**
 * Converts Decimal128 values to fixed-precision decimal strings for JSON responses.
 */
export function decimalToString(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toFixed(2);
  if (typeof value.toString === 'function') return value.toString();
  return String(value);
}

/**
 * Mongoose JSON transform helper that converts specified Decimal128 paths cleanly.
 */
export function serializeDecimalFields(ret, fields) {
  for (const field of fields) {
    if (ret[field] !== undefined && ret[field] !== null) {
      ret[field] = decimalToString(ret[field]);
    }
  }
  delete ret.__v;
  return ret;
}

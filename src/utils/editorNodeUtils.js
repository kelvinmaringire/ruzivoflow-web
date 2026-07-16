/** Shared helpers for node editor configuration panels. */

/**
 * Max outgoing (source) connections per node — allows fan-out to multiple downstream nodes.
 * Incoming-connection cardinality lives in nodeConnectionRules.json / nodeConnectionEngine.js.
 */
export const DEFAULT_SOURCE_MAX_CONNECTIONS = 3;

export function normalizeBool(value, fallback = false) {
  if (value == null) return fallback;
  if (value === true || value === false) return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

export function extractErrorMessage(err) {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (Array.isArray(data)) return data.join(' ');
  return data?.error
    ?? data?.detail
    ?? data?.message
    ?? err?.message
    ?? null;
}

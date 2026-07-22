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

/** First non-blank value of `fd` across `keys`, trimmed — e.g. a canonical field name
 * followed by its legacy/camelCase aliases. Returns null if none are set. */
export function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
}

/** Normalizes a comma-separated string or array into a clean array of trimmed,
 * non-empty strings — the shape a multi-column form field is stored/read as. */
export function loadStringArray(val) {
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (!Array.isArray(val)) return [];
  return val
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim());
}

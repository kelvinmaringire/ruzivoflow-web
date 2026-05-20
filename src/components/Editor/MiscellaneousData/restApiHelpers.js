export const MAX_RESPONSE_SIZE = 500000;
export const REQUEST_TIMEOUT_MS = 30000;
export const METHODS_WITH_OPTIONAL_BODY = ['POST', 'PUT', 'PATCH', 'DELETE'];

export const cloneDeep = (value) => {
  if (value === undefined || value === null) return value;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
};

export const headerKeyLower = (key) => (key || '').toLowerCase();

export const hasHeaderKey = (headers, name) => Object.keys(headers || {})
  .some((k) => headerKeyLower(k) === headerKeyLower(name));

export const setHeaderIfAbsent = (headers, name, value) => {
  if (!hasHeaderKey(headers, name)) {
    headers[name] = value;
  }
};

export const validateUrl = (val) => {
  if (!val) return 'URL is required';
  try {
    const parsed = new URL(val);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return 'URL must use http or https';
    }
    return true;
  } catch {
    return 'Invalid URL';
  }
};

export const truncateDisplay = (text) => {
  if (text == null) return '';
  const raw = typeof text === 'string' ? text : String(text);
  if (raw.length <= MAX_RESPONSE_SIZE) return raw;
  return `${raw.slice(0, MAX_RESPONSE_SIZE)}\n\n[TRUNCATED — response exceeds display limit]`;
};

export const getResponseContentType = (headers) => {
  if (!headers || typeof headers !== 'object') return '';
  const entry = Object.entries(headers).find(([k]) => headerKeyLower(k) === 'content-type');
  const raw = entry?.[1];
  if (!raw) return '';
  return String(raw).split(';')[0].trim().toLowerCase();
};

export const classifyResponseBody = (contentType, data) => {
  if (data == null) return 'empty';
  if (contentType.startsWith('image/')) return 'image';
  if (contentType.includes('html')) return 'html';
  if (contentType.includes('xml')) return 'xml';
  if (contentType.includes('json') || typeof data === 'object') return 'json';
  if (typeof data === 'string') return 'text';
  return 'text';
};

export const formatResponseForDisplay = (data, { pretty = true } = {}) => {
  if (data == null || data === '') return '';
  if (typeof data === 'string') return truncateDisplay(data);
  try {
    const serialized = pretty
      ? JSON.stringify(data, null, 2)
      : JSON.stringify(data);
    return truncateDisplay(serialized);
  } catch {
    return truncateDisplay(String(data));
  }
};

export const copyToClipboard = async (text) => {
  if (!navigator?.clipboard?.writeText) {
    throw new Error('Clipboard API unavailable');
  }
  await navigator.clipboard.writeText(text);
};

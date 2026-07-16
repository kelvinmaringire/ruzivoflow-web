/**
 * Rest API node helpers — request body shaping, auth, response display.
 * Kept free of Vue component state so RestAPI.vue stays focused on UI.
 */

// ---------------------------------------------------------------------------
// Upstream body
// ---------------------------------------------------------------------------

export const UPSTREAM_BODY_FORMAT_OBJECT = 'object';
export const UPSTREAM_BODY_FORMAT_ARRAY = 'array';

export function normalizeUpstreamBodyFormat(value) {
  return value === UPSTREAM_BODY_FORMAT_ARRAY
    ? UPSTREAM_BODY_FORMAT_ARRAY
    : UPSTREAM_BODY_FORMAT_OBJECT;
}

/** Shape upstream dataframe rows for JSON request bodies. */
export function formatUpstreamJsonBody(records, format = UPSTREAM_BODY_FORMAT_OBJECT) {
  if (!Array.isArray(records) || records.length === 0) {
    return normalizeUpstreamBodyFormat(format) === UPSTREAM_BODY_FORMAT_ARRAY ? [] : {};
  }
  if (normalizeUpstreamBodyFormat(format) === UPSTREAM_BODY_FORMAT_ARRAY) {
    return records;
  }
  if (records.length === 1) {
    return records[0];
  }
  return { records };
}

// ---------------------------------------------------------------------------
// Request / response utilities
// ---------------------------------------------------------------------------

export const MAX_RESPONSE_SIZE = 500000;
export const REQUEST_TIMEOUT_MS = 30000;
export const METHODS_WITH_OPTIONAL_BODY = ['POST', 'PUT', 'PATCH', 'DELETE'];

export function cloneDeep(value) {
  if (value === undefined || value === null) return value;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
}

export function headerKeyLower(key) {
  return (key || '').toLowerCase();
}

export function hasHeaderKey(headers, name) {
  return Object.keys(headers || {}).some(
    (k) => headerKeyLower(k) === headerKeyLower(name),
  );
}

export function setHeaderIfAbsent(headers, name, value) {
  if (!hasHeaderKey(headers, name)) {
    headers[name] = value;
  }
}

export function validateUrl(val) {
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
}

export function truncateDisplay(text) {
  if (text == null) return '';
  const raw = typeof text === 'string' ? text : String(text);
  if (raw.length <= MAX_RESPONSE_SIZE) return raw;
  return `${raw.slice(0, MAX_RESPONSE_SIZE)}\n\n[TRUNCATED — response exceeds display limit]`;
}

export function getResponseContentType(headers) {
  if (!headers || typeof headers !== 'object') return '';
  const entry = Object.entries(headers).find(([k]) => headerKeyLower(k) === 'content-type');
  const raw = entry?.[1];
  if (!raw) return '';
  return String(raw).split(';')[0].trim().toLowerCase();
}

export function classifyResponseBody(contentType, data) {
  if (data == null) return 'empty';
  if (contentType.startsWith('image/')) return 'image';
  if (contentType.includes('html')) return 'html';
  if (contentType.includes('xml')) return 'xml';
  if (contentType.includes('json') || typeof data === 'object') return 'json';
  if (typeof data === 'string') return 'text';
  return 'text';
}

export function formatResponseForDisplay(data, { pretty = true } = {}) {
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
}

export async function copyToClipboard(text) {
  if (!navigator?.clipboard?.writeText) {
    throw new Error('Clipboard API unavailable');
  }
  await navigator.clipboard.writeText(text);
}

// ---------------------------------------------------------------------------
// Auth helpers
// ---------------------------------------------------------------------------

const AUTH_TYPES_WITH_OBTAIN = new Set(['basic', 'bearer', 'oauth']);

/** Same key as auth-store.js — shared app login session. */
export const AUTH_TOKEN_STORAGE_KEY = 'token';

export function decodeJwtPayload(accessToken) {
  if (!accessToken || typeof accessToken !== 'string') return null;
  try {
    const base64Url = accessToken.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join(''),
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function isStoredTokenValid(tokenObj) {
  const access = tokenObj?.access;
  if (!access || typeof access !== 'string') return false;
  const payload = decodeJwtPayload(access);
  if (!payload?.exp) return true;
  return payload.exp > Math.floor(Date.now() / 1000);
}

export function readStoredAuthTokens() {
  try {
    const raw = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.access) return null;
    if (!isStoredTokenValid(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredAuthTokens(tokens = {}) {
  const access = String(tokens.access || tokens.access_token || '').trim();
  if (!access) return;
  const refresh = String(tokens.refresh || tokens.refresh_token || '').trim();
  const payload = refresh ? { access, refresh } : { access };
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, JSON.stringify(payload));
}

export function buildAuthObtainRequestBody(auth = {}) {
  if (auth.type === 'oauth') {
    const clientId = String(auth.clientId || auth.client_id || '').trim();
    const clientSecret = String(auth.clientSecret || auth.client_secret || '').trim();
    if (clientId && clientSecret) {
      return {
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      };
    }
    return {
      grant_type: 'password',
      username: auth.username || '',
      password: auth.password || '',
    };
  }
  return {
    username: String(auth.username || '').trim(),
    password: String(auth.password || ''),
  };
}

/** Authorization header value for outbound API requests (matches auth-store JWT scheme). */
export function resolveAuthorizationHeader(auth = {}) {
  const { type } = auth;
  if (type === 'basic') {
    const token = String(auth.bearerToken || auth.bearer_token || '').trim();
    if (token) return `JWT ${token}`;
    const username = String(auth.username || '').trim();
    const password = String(auth.password || '');
    if (username && password) {
      return `Basic ${btoa(`${username}:${password}`)}`;
    }
    return '';
  }
  if (type === 'bearer') {
    const token = String(auth.bearerToken || auth.bearer_token || '').trim();
    return token ? `Bearer ${token}` : '';
  }
  if (type === 'oauth') {
    const token = String(auth.oauthToken || auth.oauth_token || '').trim();
    return token ? `Bearer ${token}` : '';
  }
  return '';
}

export function authObtainUrl(auth = {}) {
  if (auth?.type === 'basic') {
    return String(auth?.authUrl || auth?.auth_url || '').trim();
  }
  return String(auth?.tokenUrl || auth?.token_url || '').trim();
}

export function authObtainButtonLabel(authType) {
  return authType === 'basic' ? 'Authenticate' : 'Obtain token';
}

export function authTypeNeedsObtainButton(authType, auth = {}) {
  if (!AUTH_TYPES_WITH_OBTAIN.has(authType)) {
    return false;
  }
  if (!authObtainUrl({ ...auth, type: authType })) {
    return false;
  }
  if (authType === 'oauth') {
    const clientId = String(auth?.clientId || auth?.client_id || '').trim();
    const clientSecret = String(auth?.clientSecret || auth?.client_secret || '').trim();
    const username = String(auth?.username || '').trim();
    const password = String(auth?.password || '').trim();
    return (clientId && clientSecret) || (username && password);
  }
  const username = String(auth?.username || '').trim();
  const password = String(auth?.password || '').trim();
  return Boolean(username && password);
}

export function authTypeHelpText(authType) {
  if (authType === 'none') {
    return 'No credentials are sent with the request.';
  }
  if (authType === 'basic') {
    return 'Set an auth URL plus username/password, then Authenticate. Tokens are saved locally; Apply request sends JWT access when authenticated.';
  }
  if (authType === 'apikey') {
    return 'The API key is sent on each Send (header or query param). No separate auth request.';
  }
  if (authType === 'bearer') {
    return 'Paste a token below, or set a token URL plus credentials and use Obtain token.';
  }
  if (authType === 'oauth') {
    return 'Paste an access token, or set a token URL plus client credentials and use Obtain token.';
  }
  return '';
}

export function extractAccessTokenFromResponse(data) {
  if (!data || typeof data !== 'object') {
    return '';
  }
  return String(data.access || data.access_token || '');
}

export function applyAuthTokensToConfig(auth, tokens = {}) {
  const access = String(tokens.access || tokens.access_token || '').trim();
  const refresh = String(tokens.refresh || tokens.refresh_token || '').trim();
  if (auth.type === 'basic') {
    auth.authVerified = true;
    if (!access) {
      return true;
    }
    auth.bearerToken = access;
    if (refresh) {
      auth.refreshToken = refresh;
    }
    writeStoredAuthTokens({ access, refresh });
    return true;
  }
  if (!access) {
    return false;
  }
  if (auth.type === 'oauth') {
    auth.oauthToken = access;
  } else {
    auth.bearerToken = access;
  }
  if (refresh) {
    auth.refreshToken = refresh;
  }
  return true;
}

export function applyAuthResultToConfig(auth, result = {}) {
  if (result.auth_verified) {
    auth.authVerified = true;
  }
  if (result.auth_tokens && Object.keys(result.auth_tokens).length) {
    return applyAuthTokensToConfig(auth, result.auth_tokens);
  }
  return Boolean(result.auth_verified);
}

export function hydrateBasicAuthFromStorage(auth) {
  if (auth?.type !== 'basic') return false;
  const stored = readStoredAuthTokens();
  if (!stored) return false;
  return applyAuthTokensToConfig(auth, stored);
}

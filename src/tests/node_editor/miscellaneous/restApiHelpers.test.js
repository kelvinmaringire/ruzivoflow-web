import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import {
  AUTH_TOKEN_STORAGE_KEY,
  MAX_RESPONSE_SIZE,
  UPSTREAM_BODY_FORMAT_ARRAY,
  UPSTREAM_BODY_FORMAT_OBJECT,
  applyAuthResultToConfig,
  applyAuthTokensToConfig,
  authObtainButtonLabel,
  authObtainUrl,
  authTypeHelpText,
  authTypeNeedsObtainButton,
  buildAuthObtainRequestBody,
  classifyResponseBody,
  cloneDeep,
  copyToClipboard,
  decodeJwtPayload,
  extractAccessTokenFromResponse,
  formatResponseForDisplay,
  formatUpstreamJsonBody,
  getResponseContentType,
  hasHeaderKey,
  headerKeyLower,
  hydrateBasicAuthFromStorage,
  isStoredTokenValid,
  normalizeUpstreamBodyFormat,
  readStoredAuthTokens,
  resolveAuthorizationHeader,
  setHeaderIfAbsent,
  truncateDisplay,
  validateUrl,
  writeStoredAuthTokens,
} from 'src/components/Editor/MiscellaneousData/utils/restApiHelpers';

/**
 * The Rest API node sends the user's own credentials to a third-party host, so
 * the parts worth pinning are the ones that decide what leaves the browser:
 * the shape of the upstream body, the Authorization header for each auth type,
 * and whether a stored token is still trusted. HTTP response headers are
 * case-insensitive by spec, so the header helpers are exercised in mixed case
 * throughout — a missed match there would mean silently re-sending a header
 * the user already set.
 */

function jwtWithExp(exp) {
  const payload = btoa(JSON.stringify({ sub: 'user', exp }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${payload}.signature`;
}

const FUTURE = Math.floor(Date.now() / 1000) + 3600;
const PAST = Math.floor(Date.now() / 1000) - 3600;

beforeEach(() => {
  window.localStorage.clear();
});

describe('normalizeUpstreamBodyFormat', () => {
  it('keeps the array format', () => {
    expect(normalizeUpstreamBodyFormat('array')).toBe(UPSTREAM_BODY_FORMAT_ARRAY);
  });

  it('defaults everything else to object', () => {
    expect(normalizeUpstreamBodyFormat('object')).toBe(UPSTREAM_BODY_FORMAT_OBJECT);
    expect(normalizeUpstreamBodyFormat(undefined)).toBe(UPSTREAM_BODY_FORMAT_OBJECT);
    expect(normalizeUpstreamBodyFormat('csv')).toBe(UPSTREAM_BODY_FORMAT_OBJECT);
  });
});

describe('formatUpstreamJsonBody', () => {
  it('posts a single upstream row as a bare object', () => {
    /** Most REST create endpoints want the resource, not a one-item wrapper. */
    expect(formatUpstreamJsonBody([{ username: 'ada' }]))
      .toEqual({ username: 'ada' });
  });

  it('wraps several rows under records', () => {
    const rows = [{ id: 1 }, { id: 2 }];
    expect(formatUpstreamJsonBody(rows)).toEqual({ records: rows });
  });

  it('sends the rows verbatim in array format', () => {
    const rows = [{ id: 1 }, { id: 2 }];
    expect(formatUpstreamJsonBody(rows, 'array')).toEqual(rows);
    expect(formatUpstreamJsonBody([{ id: 1 }], 'array')).toEqual([{ id: 1 }]);
  });

  it('sends an empty body of the right shape when there are no rows', () => {
    expect(formatUpstreamJsonBody([])).toEqual({});
    expect(formatUpstreamJsonBody([], 'array')).toEqual([]);
    expect(formatUpstreamJsonBody(null)).toEqual({});
    expect(formatUpstreamJsonBody(null, 'array')).toEqual([]);
  });
});

describe('cloneDeep', () => {
  it('returns a detached copy', () => {
    const source = { nested: { list: [1, 2] } };
    const copy = cloneDeep(source);
    copy.nested.list.push(3);
    expect(source.nested.list).toEqual([1, 2]);
  });

  it('passes null and undefined through', () => {
    expect(cloneDeep(null)).toBeNull();
    expect(cloneDeep(undefined)).toBeUndefined();
  });

  it('falls back to JSON when structuredClone cannot handle the value', () => {
    const spy = vi.spyOn(window, 'structuredClone')
      .mockImplementation(() => { throw new Error('not cloneable'); });
    expect(cloneDeep({ a: 1 })).toEqual({ a: 1 });
    spy.mockRestore();
  });
});

describe('header helpers', () => {
  it('lowercases keys defensively', () => {
    expect(headerKeyLower('Content-Type')).toBe('content-type');
    expect(headerKeyLower(null)).toBe('');
  });

  it('finds a header regardless of the case the user typed', () => {
    expect(hasHeaderKey({ 'content-type': 'application/json' }, 'Content-Type')).toBe(true);
    expect(hasHeaderKey({ 'X-Api-Key': 'k' }, 'x-api-key')).toBe(true);
    expect(hasHeaderKey({}, 'Accept')).toBe(false);
    expect(hasHeaderKey(null, 'Accept')).toBe(false);
  });

  it('adds a default header only when the user has not set one', () => {
    const headers = {};
    setHeaderIfAbsent(headers, 'Content-Type', 'application/json');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('does not overwrite a header the user already set in another case', () => {
    const headers = { 'content-type': 'application/xml' };
    setHeaderIfAbsent(headers, 'Content-Type', 'application/json');
    expect(headers).toEqual({ 'content-type': 'application/xml' });
  });
});

describe('validateUrl', () => {
  it('accepts http and https', () => {
    expect(validateUrl('https://api.example.com/items/')).toBe(true);
    expect(validateUrl('http://localhost:8000/api/')).toBe(true);
  });

  it('requires a URL', () => {
    expect(validateUrl('')).toBe('URL is required');
    expect(validateUrl(null)).toBe('URL is required');
  });

  it('rejects other schemes', () => {
    /** file:// and javascript: would make the node a local-file reader. */
    expect(validateUrl('file:///etc/passwd')).toBe('URL must use http or https');
    expect(validateUrl('ftp://example.com')).toBe('URL must use http or https');
  });

  it('rejects unparseable input', () => {
    expect(validateUrl('api.example.com/items')).toBe('Invalid URL');
  });
});

describe('truncateDisplay', () => {
  it('leaves short responses alone', () => {
    expect(truncateDisplay('hello')).toBe('hello');
  });

  it('marks oversized responses as truncated', () => {
    const result = truncateDisplay('x'.repeat(MAX_RESPONSE_SIZE + 10));
    expect(result).toContain('[TRUNCATED');
    expect(result.length).toBeLessThan(MAX_RESPONSE_SIZE + 200);
  });

  it('handles null and non-strings', () => {
    expect(truncateDisplay(null)).toBe('');
    expect(truncateDisplay(undefined)).toBe('');
    expect(truncateDisplay(42)).toBe('42');
  });
});

describe('getResponseContentType', () => {
  it('reads the header whatever case the server used', () => {
    expect(getResponseContentType({ 'Content-Type': 'application/json' })).toBe('application/json');
    expect(getResponseContentType({ 'content-type': 'application/json' })).toBe('application/json');
  });

  it('drops charset and other parameters', () => {
    expect(getResponseContentType({ 'Content-Type': 'text/html; charset=utf-8' }))
      .toBe('text/html');
  });

  it('returns empty when the header is missing', () => {
    expect(getResponseContentType({})).toBe('');
    expect(getResponseContentType(null)).toBe('');
  });
});

describe('classifyResponseBody', () => {
  it('picks the renderer from the content type', () => {
    expect(classifyResponseBody('application/json', { a: 1 })).toBe('json');
    expect(classifyResponseBody('text/html', '<p>hi</p>')).toBe('html');
    expect(classifyResponseBody('application/xml', '<a/>')).toBe('xml');
    expect(classifyResponseBody('image/png', 'binary')).toBe('image');
    expect(classifyResponseBody('text/plain', 'hi')).toBe('text');
  });

  it('treats an object body as json even with an unhelpful content type', () => {
    expect(classifyResponseBody('', { a: 1 })).toBe('json');
    expect(classifyResponseBody('application/octet-stream', { a: 1 })).toBe('json');
  });

  it('reports an absent body as empty', () => {
    expect(classifyResponseBody('application/json', null)).toBe('empty');
    expect(classifyResponseBody('application/json', undefined)).toBe('empty');
  });
});

describe('formatResponseForDisplay', () => {
  it('pretty-prints objects by default', () => {
    expect(formatResponseForDisplay({ a: 1 })).toBe('{\n  "a": 1\n}');
  });

  it('can compact the output', () => {
    expect(formatResponseForDisplay({ a: 1 }, { pretty: false })).toBe('{"a":1}');
  });

  it('shows strings as they came back', () => {
    expect(formatResponseForDisplay('<p>hi</p>')).toBe('<p>hi</p>');
  });

  it('shows nothing for an empty body', () => {
    expect(formatResponseForDisplay(null)).toBe('');
    expect(formatResponseForDisplay('')).toBe('');
  });

  it('falls back to a string rather than blanking on a circular body', () => {
    const circular = {};
    circular.self = circular;
    expect(formatResponseForDisplay(circular)).toContain('object');
  });
});

describe('copyToClipboard', () => {
  it('writes the text to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await copyToClipboard('response body');

    expect(writeText).toHaveBeenCalledWith('response body');
    vi.unstubAllGlobals();
  });

  it('reports when the browser has no clipboard access', async () => {
    /** Non-secure origins have no navigator.clipboard; the panel shows a notice. */
    vi.stubGlobal('navigator', {});

    await expect(copyToClipboard('x')).rejects.toThrow('Clipboard API unavailable');
    vi.unstubAllGlobals();
  });
});

describe('decodeJwtPayload', () => {
  it('decodes the claims', () => {
    expect(decodeJwtPayload(jwtWithExp(FUTURE))).toMatchObject({ sub: 'user', exp: FUTURE });
  });

  it('returns null for anything that is not a JWT', () => {
    expect(decodeJwtPayload('')).toBeNull();
    expect(decodeJwtPayload(null)).toBeNull();
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
    expect(decodeJwtPayload('header.!!!not-base64!!!.sig')).toBeNull();
  });
});

describe('isStoredTokenValid', () => {
  it('accepts an unexpired token', () => {
    expect(isStoredTokenValid({ access: jwtWithExp(FUTURE) })).toBe(true);
  });

  it('rejects an expired token', () => {
    expect(isStoredTokenValid({ access: jwtWithExp(PAST) })).toBe(false);
  });

  it('rejects a missing access token', () => {
    expect(isStoredTokenValid({})).toBe(false);
    expect(isStoredTokenValid(null)).toBe(false);
    expect(isStoredTokenValid({ access: 123 })).toBe(false);
  });

  it('accepts an opaque token that carries no expiry', () => {
    expect(isStoredTokenValid({ access: 'opaque-token' })).toBe(true);
  });
});

describe('stored auth tokens', () => {
  it('round-trips access and refresh through localStorage', () => {
    writeStoredAuthTokens({ access: jwtWithExp(FUTURE), refresh: 'r1' });
    expect(readStoredAuthTokens()).toEqual({ access: jwtWithExp(FUTURE), refresh: 'r1' });
  });

  it('accepts the snake_case token field names', () => {
    writeStoredAuthTokens({ access_token: jwtWithExp(FUTURE), refresh_token: 'r1' });
    expect(readStoredAuthTokens().refresh).toBe('r1');
  });

  it('omits refresh when the server did not send one', () => {
    writeStoredAuthTokens({ access: jwtWithExp(FUTURE) });
    expect(readStoredAuthTokens()).toEqual({ access: jwtWithExp(FUTURE) });
  });

  it('writes nothing when there is no access token', () => {
    writeStoredAuthTokens({ refresh: 'r1' });
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('reads nothing when storage is empty or corrupt', () => {
    expect(readStoredAuthTokens()).toBeNull();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'not json');
    expect(readStoredAuthTokens()).toBeNull();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, JSON.stringify({ refresh: 'r' }));
    expect(readStoredAuthTokens()).toBeNull();
  });

  it('refuses to hand back an expired token', () => {
    window.localStorage.setItem(
      AUTH_TOKEN_STORAGE_KEY,
      JSON.stringify({ access: jwtWithExp(PAST) }),
    );
    expect(readStoredAuthTokens()).toBeNull();
  });
});

describe('buildAuthObtainRequestBody', () => {
  it('sends username and password for basic and bearer', () => {
    expect(buildAuthObtainRequestBody({ type: 'basic', username: ' ada ', password: 'pw' }))
      .toEqual({ username: 'ada', password: 'pw' });
    expect(buildAuthObtainRequestBody({ type: 'bearer', username: 'ada', password: 'pw' }))
      .toEqual({ username: 'ada', password: 'pw' });
  });

  it('prefers the client credentials grant for oauth', () => {
    expect(buildAuthObtainRequestBody({ type: 'oauth', clientId: 'cid', clientSecret: 'sec' }))
      .toEqual({ grant_type: 'client_credentials', client_id: 'cid', client_secret: 'sec' });
  });

  it('accepts snake_case oauth client fields', () => {
    expect(buildAuthObtainRequestBody({
      type: 'oauth', client_id: 'cid', client_secret: 'sec',
    }).grant_type).toBe('client_credentials');
  });

  it('falls back to the password grant when there is no client secret', () => {
    expect(buildAuthObtainRequestBody({ type: 'oauth', username: 'ada', password: 'pw' }))
      .toEqual({ grant_type: 'password', username: 'ada', password: 'pw' });
  });
});

describe('resolveAuthorizationHeader', () => {
  it('sends the app JWT scheme once basic auth has produced a token', () => {
    expect(resolveAuthorizationHeader({ type: 'basic', bearerToken: 'tok' })).toBe('JWT tok');
  });

  it('falls back to a Basic credential pair before authenticating', () => {
    expect(resolveAuthorizationHeader({ type: 'basic', username: 'ada', password: 'pw' }))
      .toBe(`Basic ${btoa('ada:pw')}`);
  });

  it('sends nothing for basic auth with nothing to send', () => {
    expect(resolveAuthorizationHeader({ type: 'basic', username: 'ada' })).toBe('');
  });

  it('sends a bearer token', () => {
    expect(resolveAuthorizationHeader({ type: 'bearer', bearerToken: ' tok ' })).toBe('Bearer tok');
    expect(resolveAuthorizationHeader({ type: 'bearer', bearer_token: 'tok' })).toBe('Bearer tok');
  });

  it('sends the oauth access token as a bearer token', () => {
    expect(resolveAuthorizationHeader({ type: 'oauth', oauthToken: 'tok' })).toBe('Bearer tok');
  });

  it('sends no header for none, apikey or an unset auth type', () => {
    /** API keys go in a header or query param chosen elsewhere, not here. */
    expect(resolveAuthorizationHeader({ type: 'none' })).toBe('');
    expect(resolveAuthorizationHeader({ type: 'apikey', apiKey: 'k' })).toBe('');
    expect(resolveAuthorizationHeader({})).toBe('');
  });

  it('sends no header when the token is blank', () => {
    expect(resolveAuthorizationHeader({ type: 'bearer', bearerToken: '   ' })).toBe('');
    expect(resolveAuthorizationHeader({ type: 'oauth', oauthToken: '' })).toBe('');
  });
});

describe('authObtainUrl', () => {
  it('uses authUrl for basic and tokenUrl for the rest', () => {
    expect(authObtainUrl({ type: 'basic', authUrl: ' https://x/login/ ' })).toBe('https://x/login/');
    expect(authObtainUrl({ type: 'bearer', tokenUrl: 'https://x/token/' })).toBe('https://x/token/');
  });

  it('accepts the snake_case field names', () => {
    expect(authObtainUrl({ type: 'basic', auth_url: 'https://x/login/' })).toBe('https://x/login/');
    expect(authObtainUrl({ type: 'oauth', token_url: 'https://x/token/' })).toBe('https://x/token/');
  });

  it('returns empty when unset', () => {
    expect(authObtainUrl({})).toBe('');
    expect(authObtainUrl(null)).toBe('');
  });
});

describe('authTypeNeedsObtainButton', () => {
  const basic = { authUrl: 'https://x/login/', username: 'ada', password: 'pw' };

  it('shows the button once basic auth has a URL and credentials', () => {
    expect(authTypeNeedsObtainButton('basic', basic)).toBe(true);
  });

  it('hides it while anything is missing', () => {
    expect(authTypeNeedsObtainButton('basic', { ...basic, password: '' })).toBe(false);
    expect(authTypeNeedsObtainButton('basic', { ...basic, authUrl: '' })).toBe(false);
  });

  it('shows it for oauth with either credential pair', () => {
    /**
     * Truthy rather than `true`: unlike the basic branch, the oauth branch
     * returns the raw `(a && b) || (c && d)` result, so it yields the last
     * credential string. The panel only uses it in a v-if, but the two
     * branches of the same function disagree on return type.
     */
    const url = { tokenUrl: 'https://x/token/' };
    expect(authTypeNeedsObtainButton('oauth', { ...url, clientId: 'c', clientSecret: 's' }))
      .toBeTruthy();
    expect(authTypeNeedsObtainButton('oauth', { ...url, username: 'ada', password: 'pw' }))
      .toBeTruthy();
    expect(authTypeNeedsObtainButton('oauth', { ...url, clientId: 'c' })).toBeFalsy();
    expect(authTypeNeedsObtainButton('oauth', { clientId: 'c', clientSecret: 's' })).toBe(false);
  });

  it('never shows it for auth types with nothing to obtain', () => {
    expect(authTypeNeedsObtainButton('none', basic)).toBe(false);
    expect(authTypeNeedsObtainButton('apikey', basic)).toBe(false);
  });
});

describe('auth labels and help text', () => {
  it('labels the button per auth type', () => {
    expect(authObtainButtonLabel('basic')).toBe('Authenticate');
    expect(authObtainButtonLabel('bearer')).toBe('Obtain token');
  });

  it('explains every auth type the panel offers', () => {
    ['none', 'basic', 'apikey', 'bearer', 'oauth'].forEach((type) => {
      expect(authTypeHelpText(type)).not.toBe('');
    });
    expect(authTypeHelpText('unknown')).toBe('');
  });
});

describe('extractAccessTokenFromResponse', () => {
  it('reads either token field name', () => {
    expect(extractAccessTokenFromResponse({ access: 'tok' })).toBe('tok');
    expect(extractAccessTokenFromResponse({ access_token: 'tok' })).toBe('tok');
  });

  it('returns empty when there is no token', () => {
    expect(extractAccessTokenFromResponse({})).toBe('');
    expect(extractAccessTokenFromResponse(null)).toBe('');
    expect(extractAccessTokenFromResponse('tok')).toBe('');
  });
});

describe('applyAuthTokensToConfig', () => {
  it('stores basic auth tokens for reuse across sessions', () => {
    const auth = { type: 'basic' };
    expect(applyAuthTokensToConfig(auth, { access: jwtWithExp(FUTURE), refresh: 'r1' })).toBe(true);
    expect(auth.authVerified).toBe(true);
    expect(auth.bearerToken).toBe(jwtWithExp(FUTURE));
    expect(auth.refreshToken).toBe('r1');
    expect(readStoredAuthTokens().refresh).toBe('r1');
  });

  it('marks basic auth verified even when the server returned no token', () => {
    const auth = { type: 'basic' };
    expect(applyAuthTokensToConfig(auth, {})).toBe(true);
    expect(auth.authVerified).toBe(true);
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('puts the oauth token on the oauth field', () => {
    const auth = { type: 'oauth' };
    expect(applyAuthTokensToConfig(auth, { access_token: 'tok' })).toBe(true);
    expect(auth.oauthToken).toBe('tok');
    expect(auth.bearerToken).toBeUndefined();
  });

  it('puts a bearer token on the bearer field', () => {
    const auth = { type: 'bearer' };
    expect(applyAuthTokensToConfig(auth, { access: 'tok' })).toBe(true);
    expect(auth.bearerToken).toBe('tok');
  });

  it('does not store non-basic tokens in shared app storage', () => {
    /** Third-party API tokens are not the app's own login session. */
    applyAuthTokensToConfig({ type: 'bearer' }, { access: jwtWithExp(FUTURE) });
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('reports failure when a non-basic type got no token', () => {
    expect(applyAuthTokensToConfig({ type: 'bearer' }, {})).toBe(false);
  });
});

describe('applyAuthResultToConfig', () => {
  it('applies tokens the backend returned', () => {
    const auth = { type: 'bearer' };
    expect(applyAuthResultToConfig(auth, { auth_tokens: { access: 'tok' } })).toBe(true);
    expect(auth.bearerToken).toBe('tok');
  });

  it('honours a bare verification with no tokens', () => {
    const auth = { type: 'basic' };
    expect(applyAuthResultToConfig(auth, { auth_verified: true })).toBe(true);
    expect(auth.authVerified).toBe(true);
  });

  it('reports failure for an empty result', () => {
    expect(applyAuthResultToConfig({ type: 'bearer' }, {})).toBe(false);
    expect(applyAuthResultToConfig({ type: 'bearer' }, { auth_tokens: {} })).toBe(false);
  });
});

describe('hydrateBasicAuthFromStorage', () => {
  it('reuses a valid stored session so the user need not re-authenticate', () => {
    writeStoredAuthTokens({ access: jwtWithExp(FUTURE), refresh: 'r1' });
    const auth = { type: 'basic' };
    expect(hydrateBasicAuthFromStorage(auth)).toBe(true);
    expect(auth.bearerToken).toBe(jwtWithExp(FUTURE));
    expect(auth.authVerified).toBe(true);
  });

  it('ignores an expired stored session', () => {
    window.localStorage.setItem(
      AUTH_TOKEN_STORAGE_KEY,
      JSON.stringify({ access: jwtWithExp(PAST) }),
    );
    const auth = { type: 'basic' };
    expect(hydrateBasicAuthFromStorage(auth)).toBe(false);
    expect(auth.bearerToken).toBeUndefined();
  });

  it('does nothing when there is nothing stored', () => {
    expect(hydrateBasicAuthFromStorage({ type: 'basic' })).toBe(false);
  });

  it('leaves other auth types alone', () => {
    writeStoredAuthTokens({ access: jwtWithExp(FUTURE) });
    const auth = { type: 'bearer' };
    expect(hydrateBasicAuthFromStorage(auth)).toBe(false);
    expect(auth.bearerToken).toBeUndefined();
  });
});

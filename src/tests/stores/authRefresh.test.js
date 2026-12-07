import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import {
  useAuthStore, readStoredToken, hasValidStoredSession, isTokenExpired,
} from 'src/stores/auth-store';

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

/** Minimal unsigned JWT — only the `exp` claim is ever read client-side. */
function jwt(expOffsetSeconds) {
  const b64 = (obj) => btoa(JSON.stringify(obj))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ user_id: 7, exp })}.sig`;
}

const DAY = 60 * 60 * 24;

function storeTokens(access, refresh) {
  window.localStorage.setItem('token', JSON.stringify({ access, refresh }));
}

beforeEach(() => {
  window.localStorage.clear();
  api.post.mockReset();
  api.defaults.headers.common.Authorization = '';
  setActivePinia(createPinia());
});

describe('stored session validity', () => {
  it('keeps the pair when the access token has expired but the refresh token has not', () => {
    storeTokens(jwt(-60), jwt(DAY * 6));

    expect(readStoredToken()).not.toBe('');
    expect(hasValidStoredSession()).toBe(true);
    expect(window.localStorage.getItem('token')).not.toBeNull();
  });

  it('drops the pair once both tokens have expired', () => {
    storeTokens(jwt(-DAY * 2), jwt(-60));

    expect(readStoredToken()).toBe('');
    expect(hasValidStoredSession()).toBe(false);
    expect(window.localStorage.getItem('token')).toBeNull();
  });

  it('treats a token expiring within the skew window as expired', () => {
    expect(isTokenExpired(jwt(10))).toBe(true);
    expect(isTokenExpired(jwt(DAY))).toBe(false);
  });
});

describe('refreshAccessToken', () => {
  it('swaps the access token and keeps the existing refresh token', async () => {
    const refresh = jwt(DAY * 6);
    storeTokens(jwt(-60), refresh);

    const nextAccess = jwt(DAY);
    api.post.mockResolvedValue({ data: { access: nextAccess } });

    const store = useAuthStore();
    const ok = await store.refreshAccessToken();

    expect(ok).toBe(true);
    expect(api.post).toHaveBeenCalledWith('api/token/refresh/', { refresh });

    const persisted = JSON.parse(window.localStorage.getItem('token'));
    expect(persisted).toEqual({ access: nextAccess, refresh });
    expect(store.isAuthenticated).toBe(true);
    expect(api.defaults.headers.common.Authorization).toBe(`Bearer ${nextAccess}`);
  });

  it('de-dupes concurrent refreshes into a single request', async () => {
    storeTokens(jwt(-60), jwt(DAY * 6));
    api.post.mockResolvedValue({ data: { access: jwt(DAY) } });

    const store = useAuthStore();
    const results = await Promise.all([
      store.refreshAccessToken(),
      store.refreshAccessToken(),
      store.refreshAccessToken(),
    ]);

    expect(results).toEqual([true, true, true]);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('logs out when the refresh token is rejected', async () => {
    storeTokens(jwt(-60), jwt(DAY * 6));
    api.post.mockRejectedValue({ response: { status: 401 } });

    const store = useAuthStore();
    const ok = await store.refreshAccessToken();

    expect(ok).toBe(false);
    expect(store.isAuthenticated).toBe(false);
    expect(window.localStorage.getItem('token')).toBeNull();
    expect(api.defaults.headers.common.Authorization).toBe('');
  });

  it('keeps the session when the refresh cannot reach the server', async () => {
    const refresh = jwt(DAY * 6);
    storeTokens(jwt(-60), refresh);
    // axios network error: no `response` at all.
    api.post.mockRejectedValue(Object.assign(new Error('Network Error'), { request: {} }));

    const store = useAuthStore();
    const ok = await store.refreshAccessToken();

    expect(ok).toBe(false);
    // Being offline must not sign the user out of a still-valid session.
    expect(store.isAuthenticated).toBe(true);
    expect(JSON.parse(window.localStorage.getItem('token')).refresh).toBe(refresh);
  });

  it('keeps the session when the refresh hits a server error', async () => {
    storeTokens(jwt(-60), jwt(DAY * 6));
    api.post.mockRejectedValue({ response: { status: 502 } });

    const store = useAuthStore();

    expect(await store.refreshAccessToken()).toBe(false);
    expect(store.isAuthenticated).toBe(true);
    expect(window.localStorage.getItem('token')).not.toBeNull();
  });

  it('retries on a later call after a transport failure', async () => {
    storeTokens(jwt(-60), jwt(DAY * 6));
    api.post.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { request: {} }));

    const store = useAuthStore();
    expect(await store.refreshAccessToken()).toBe(false);

    const nextAccess = jwt(DAY);
    api.post.mockResolvedValueOnce({ data: { access: nextAccess } });

    expect(await store.refreshAccessToken()).toBe(true);
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.defaults.headers.common.Authorization).toBe(`Bearer ${nextAccess}`);
  });

  it('does not call the API when the refresh token has expired', async () => {
    storeTokens(jwt(-DAY * 2), jwt(-60));

    const store = useAuthStore();
    const ok = await store.refreshAccessToken();

    expect(ok).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
    expect(store.isAuthenticated).toBe(false);
  });
});

describe('initAuth', () => {
  it('refreshes up front when the stored access token has expired', async () => {
    const refresh = jwt(DAY * 6);
    storeTokens(jwt(-60), refresh);

    const nextAccess = jwt(DAY);
    api.post.mockResolvedValue({ data: { access: nextAccess } });

    const store = useAuthStore();
    await store.initAuth();

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(store.isAuthenticated).toBe(true);
    expect(api.defaults.headers.common.Authorization).toBe(`Bearer ${nextAccess}`);
  });

  it('does not refresh while the access token is still good', async () => {
    storeTokens(jwt(DAY), jwt(DAY * 6));

    const store = useAuthStore();
    await store.initAuth();

    expect(api.post).not.toHaveBeenCalled();
    expect(store.isAuthenticated).toBe(true);
  });
});

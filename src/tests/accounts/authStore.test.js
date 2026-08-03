import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useAuthStore } from 'src/stores/auth-store';

/**
 * Sign-in, sign-up and sign-out. The token *refresh* half of this store is
 * covered by src/tests/stores/authRefresh.test.js.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const DAY = 60 * 60 * 24;

/**
 * Minimal unsigned JWT. `user_id` is a string because that is what SimpleJWT
 * 5.5 actually puts in the claim (see accounts/tests/test_social_auth.py).
 */
function jwt(expOffsetSeconds = DAY, userId = '7') {
  const b64 = (obj) => btoa(JSON.stringify(obj))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ user_id: userId, exp })}.sig`;
}

function tokenPair() {
  return { access: jwt(DAY), refresh: jwt(DAY * 7) };
}

beforeEach(() => {
  window.localStorage.clear();
  api.get.mockReset();
  api.post.mockReset();
  api.defaults.headers.common.Authorization = '';
  setActivePinia(createPinia());
});

describe('doLogin', () => {
  it('posts the credentials to the SimpleJWT endpoint', async () => {
    const pair = tokenPair();
    api.post.mockResolvedValue({ data: pair });

    await useAuthStore().doLogin({ username: 'jane', password: 'secret123' });

    expect(api.post).toHaveBeenCalledWith('api/token/', { username: 'jane', password: 'secret123' });
  });

  it('persists the pair and authorizes later requests', async () => {
    const pair = tokenPair();
    api.post.mockResolvedValue({ data: pair });

    const store = useAuthStore();
    await store.doLogin({ username: 'jane', password: 'secret123' });

    expect(store.isAuthenticated).toBe(true);
    expect(store.token).toEqual(pair);
    expect(JSON.parse(window.localStorage.getItem('token'))).toEqual(pair);
    expect(api.defaults.headers.common.Authorization).toBe(`Bearer ${pair.access}`);
  });

  it('leaves the session signed out when the credentials are rejected', async () => {
    api.post.mockRejectedValue({ response: { status: 401, data: { detail: 'No active account' } } });

    const store = useAuthStore();

    // The page renders the error, so the rejection has to reach the caller.
    await expect(store.doLogin({ username: 'jane', password: 'wrong' })).rejects.toBeTruthy();
    expect(store.isAuthenticated).toBe(false);
    expect(window.localStorage.getItem('token')).toBeNull();
    expect(api.defaults.headers.common.Authorization).toBe('');
  });
});

describe('applyTokenPair', () => {
  it('signs in from tokens handed over by the Google bridge', () => {
    const pair = tokenPair();

    const store = useAuthStore();
    store.applyTokenPair(pair);

    expect(store.isAuthenticated).toBe(true);
    expect(JSON.parse(window.localStorage.getItem('token'))).toEqual(pair);
    expect(api.defaults.headers.common.Authorization).toBe(`Bearer ${pair.access}`);
    // No call to api/token/ — the tokens are already minted.
    expect(api.post).not.toHaveBeenCalled();
  });

  it('records the user id carried in the access token', () => {
    const store = useAuthStore();
    store.applyTokenPair({ access: jwt(DAY, '42'), refresh: jwt(DAY * 7) });

    expect(store.user_id).toBe('42');
  });
});

describe('doRegister', () => {
  it('posts the signup body to the accounts endpoint', async () => {
    api.post.mockResolvedValue({ data: { id: 7, username: 'jane' } });

    await useAuthStore().doRegister({ username: 'jane', email: 'j@example.com', password: 'secret123' });

    expect(api.post).toHaveBeenCalledWith('api/accounts/', {
      username: 'jane',
      email: 'j@example.com',
      password: 'secret123',
    });
  });

  it('does not sign the new account in', async () => {
    api.post.mockResolvedValue({ data: { id: 7 } });

    const store = useAuthStore();
    await store.doRegister({ username: 'jane', password: 'secret123' });

    expect(store.isAuthenticated).toBe(false);
    expect(window.localStorage.getItem('token')).toBeNull();
  });

  it('surfaces a field error so the form can show it', async () => {
    api.post.mockRejectedValue({
      response: { status: 400, data: { username: ['A user with that username already exists.'] } },
    });

    await expect(useAuthStore().doRegister({ username: 'jane' })).rejects.toMatchObject({
      response: { status: 400 },
    });
  });
});

describe('logout', () => {
  it('clears the token everywhere it was written', () => {
    const store = useAuthStore();
    store.applyTokenPair(tokenPair());

    store.logout();

    expect(store.isAuthenticated).toBe(false);
    expect(store.token).toBe('');
    expect(window.localStorage.getItem('token')).toBeNull();
    expect(api.defaults.headers.common.Authorization).toBe('');
  });

  it('is safe to call when nobody is signed in', () => {
    const store = useAuthStore();

    expect(() => store.logout()).not.toThrow();
    expect(store.isAuthenticated).toBe(false);
  });
});

describe('fetchUsers', () => {
  it('stores what the scoped list endpoint returns', async () => {
    const me = [{ id: 7, username: 'jane' }];
    api.get.mockResolvedValue({ data: me });

    const store = useAuthStore();
    await store.fetchUsers();

    expect(api.get).toHaveBeenCalledWith('api/accounts/');
    expect(store.users).toEqual(me);
  });
});

describe('token getters', () => {
  it('reads the claims out of the stored access token', () => {
    const store = useAuthStore();
    store.applyTokenPair({ access: jwt(DAY, '42'), refresh: jwt(DAY * 7) });

    expect(store.decodeToken.user_id).toBe('42');
    expect(store.userId).toBe('42');
  });

  it('reports empty claims when signed out', () => {
    const store = useAuthStore();

    expect(store.decodeToken).toEqual({});
    expect(store.userId).toBeUndefined();
  });

  it('does not resolve `profile`, because userId is a string and ids are numbers', () => {
    /**
     * Known defect, kept pinned here rather than hidden: the JWT `user_id`
     * claim decodes as '42' while /api/accounts/ returns id 42, and the getter
     * compares them with ===. Every real call site already works around it by
     * casting (BillingPage.vue, ProfilePage.vue). Fixing the getter to compare
     * Number(userId) should flip this expectation to the user object.
     */
    const store = useAuthStore();
    store.applyTokenPair({ access: jwt(DAY, '42'), refresh: jwt(DAY * 7) });
    store.users = [{ id: 42, username: 'jane' }];

    expect(store.profile).toBeUndefined();
    expect(store.users.find((u) => u.id === Number(store.userId))).toEqual({ id: 42, username: 'jane' });
  });
});

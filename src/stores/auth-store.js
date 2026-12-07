import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';

function decodeAccessToken(accessToken) {
  if (!accessToken) return null;
  try {
    const base64Url = accessToken.split('.')[1];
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

/** SimpleJWT's refresh endpoint (see the API's ruzivoflow/urls.py). */
const REFRESH_ENDPOINT = 'api/token/refresh/';

/**
 * Treat a token as expired slightly early, so a request that is already in
 * flight when the clock rolls over doesn't land just after expiry.
 */
const EXPIRY_SKEW_SECONDS = 30;

export function isTokenExpired(jwt, skewSeconds = EXPIRY_SKEW_SECONDS) {
  const payload = decodeAccessToken(jwt);
  if (!payload?.exp) return true;
  return payload.exp <= Math.floor(Date.now() / 1000) + skewSeconds;
}

function clearStoredToken() {
  window.localStorage.removeItem('token');
}

function readTokenPair() {
  try {
    const raw = window.localStorage.getItem('token');
    return raw ? JSON.parse(raw) : '';
  } catch {
    clearStoredToken();
    return '';
  }
}

/**
 * Reads the persisted token pair, keeping it while the session is still
 * recoverable and dropping it otherwise.
 *
 * "Recoverable" means either token is alive: an expired *access* token is not
 * the end of the session, because the refresh token (7 days, vs 1 day for
 * access — see SIMPLE_JWT in the API settings) can mint a new one. Only once
 * the refresh token is gone is the user genuinely signed out.
 *
 * This runs at store construction (not just in initAuth) so `isAuthenticated`
 * is trustworthy on the very first tick — the Electron root route resolves
 * before App.vue mounts, and it has to know whether to open the dashboard or
 * the login page.
 */
export function readStoredToken() {
  const pair = readTokenPair();
  if (!pair?.access) {
    clearStoredToken();
    return '';
  }

  // No skew on the refresh token: it decides whether the session is over at
  // all, so don't discard a still-usable one 30s early.
  if (isTokenExpired(pair.access) && isTokenExpired(pair.refresh, 0)) {
    clearStoredToken();
    return '';
  }

  return pair;
}

/** Sync check for route guards/redirects that must not depend on an active pinia. */
export function hasValidStoredSession() {
  return readStoredToken() !== '';
}

/**
 * De-dupes concurrent refreshes. App.vue fires ~9 dashboard requests in
 * parallel, so an expired access token would otherwise mean nine simultaneous
 * refresh calls, eight of them wasted.
 */
let refreshRequest = null;

export const useAuthStore = defineStore('auth', {
  state: () => {
    const token = readStoredToken();
    return {
      users: [],
      token,
      isAuthenticated: token !== '',
    };
  },

  getters: {
    decodeToken(state) {
      if (state.token && state.token.access) {
        const accessToken = state.token.access;
        const base64Url = accessToken.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
            .join(''),
        );
        return JSON.parse(jsonPayload);
      }
      return {};
    },
    userId() {
      const decodedToken = this.decodeToken;
      return decodedToken.user_id;
    },
    profile(state) {
      const { userId } = this;
      const { users } = state;
      return users.find((user) => user.id === userId);
    },
  },

  actions: {
    async fetchUsers() {
      const response = await api.get('api/accounts/');
      this.users = response.data;
    },
    async doLogin(credentials) {
      const response = await api.post('api/token/', credentials);
      this.applyTokenPair(response.data);
    },

    // Shared by doLogin and the Google OAuth bridge (SocialAuthCallback.vue) -
    // both end up with the same { access, refresh } shape to store.
    applyTokenPair(tokenPair) {
      this.token = tokenPair;
      this.isAuthenticated = true;
      window.localStorage.setItem('token', JSON.stringify(tokenPair));
      api.defaults.headers.common.Authorization = `Bearer ${tokenPair.access}`;
      this.getMe(tokenPair);
    },

    async doRegister(userData) {
      await api.post('api/accounts/', userData);
    },

    async doContact(formData) {
      await api.post('contact_form/', formData);
    },

    logout() {
      api.defaults.headers.common.Authorization = '';
      this.token = '';
      window.localStorage.removeItem('token');
      this.isAuthenticated = false;
      refreshRequest = null;
    },

    /**
     * Trades the refresh token for a fresh access token.
     *
     * Returns true when a new access token was obtained. A failure only clears
     * the session when the *server* rejected the refresh token; a network
     * error leaves it in place, so being briefly offline doesn't sign the user
     * out of a session that is still perfectly valid. Callers that need to
     * know whether the session survived should read `isAuthenticated`.
     */
    async refreshAccessToken() {
      const pair = readTokenPair();

      if (!pair?.refresh || isTokenExpired(pair.refresh, 0)) {
        this.logout();
        return false;
      }

      if (!refreshRequest) {
        // Deliberately not awaited here: the promise is shared, so parallel
        // callers join the same request instead of starting their own.
        refreshRequest = api
          .post(REFRESH_ENDPOINT, { refresh: pair.refresh })
          .finally(() => {
            refreshRequest = null;
          });
      }

      try {
        const { data } = await refreshRequest;

        // ROTATE_REFRESH_TOKENS is off server-side, so the response carries a
        // new access token only — keep the refresh token we already hold.
        const next = { ...pair, ...data };

        this.token = next;
        this.isAuthenticated = true;
        window.localStorage.setItem('token', JSON.stringify(next));
        api.defaults.headers.common.Authorization = `Bearer ${next.access}`;
        return true;
      } catch (error) {
        // SimpleJWT answers 401 for an expired/blacklisted refresh token and
        // 400 for a malformed one — either way the session is unrecoverable.
        // Anything else (no response at all: offline, DNS, timeout, 5xx) is a
        // transport problem, so keep the credentials and let the caller fail.
        const status = error?.response?.status;
        if (status === 400 || status === 401 || status === 403) {
          this.logout();
        }
        return false;
      }
    },

    async getMe(token) {
      const accessToken = token.access;
      const base64Url = accessToken.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
          .join(''),
      );
      const parsedPayload = JSON.parse(jsonPayload);
      this.user_id = parsedPayload.user_id;
    },

    async initAuth() {
      const storedToken = readStoredToken();

      if (!storedToken) {
        // readStoredToken already cleared localStorage for expired/corrupt entries.
        this.token = '';
        this.isAuthenticated = false;
        api.defaults.headers.common.Authorization = '';
        return;
      }

      this.token = storedToken;
      this.isAuthenticated = true;
      api.defaults.headers.common.Authorization = `Bearer ${storedToken.access}`;

      // Session survived on the refresh token alone (app reopened more than a
      // day later): renew now, before App.vue fires the dashboard prefetch,
      // so those requests don't all 401 and queue behind the interceptor.
      if (isTokenExpired(storedToken.access)) {
        await this.refreshAccessToken();
      }
    },
  },
});

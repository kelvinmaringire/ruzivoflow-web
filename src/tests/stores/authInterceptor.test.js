import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import bootFn from 'src/boot/axios';

/**
 * Captures the rejection handler that boot/axios registers, so the 401 ->
 * refresh -> replay path can be exercised without a live server.
 */
const { axiosMock, apiInstance } = vi.hoisted(() => {
  const instance = {
    defaults: { headers: { common: {} } },
    interceptors: { response: { use: vi.fn() } },
    request: vi.fn(),
  };
  return {
    apiInstance: instance,
    axiosMock: { default: { create: vi.fn(() => instance) } },
  };
});

vi.mock('axios', () => axiosMock);
vi.mock('quasar', () => ({
  boot: (fn) => fn,
  Platform: { is: { electron: false } },
}));

const refreshAccessToken = vi.fn();
const authState = { isAuthenticated: true };
vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({
    refreshAccessToken,
    get isAuthenticated() { return authState.isAuthenticated; },
  }),
}));

let onRejected;
const router = { replace: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  apiInstance.defaults.headers.common.Authorization = '';
  authState.isAuthenticated = true;

  bootFn({ app: { config: { globalProperties: {} } }, router });
  [, onRejected] = apiInstance.interceptors.response.use.mock.calls.at(-1);
});

function unauthorized(config) {
  return { response: { status: 401 }, config };
}

describe('401 refresh interceptor', () => {
  it('replays the original request with the new token after a refresh', async () => {
    refreshAccessToken.mockResolvedValue(true);
    apiInstance.defaults.headers.common.Authorization = 'Bearer fresh-token';
    apiInstance.request.mockResolvedValue({ data: 'replayed' });

    const config = { url: 'api/workflows/', headers: { 'X-Keep': '1' } };
    const result = await onRejected(unauthorized(config));

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ data: 'replayed' });

    const replayed = apiInstance.request.mock.calls[0][0];
    expect(replayed.headers.Authorization).toBe('Bearer fresh-token');
    expect(replayed.headers['X-Keep']).toBe('1');
    expect(replayed.retriedAfterTokenRefresh).toBe(true);
  });

  it('redirects and rethrows when the session is actually over', async () => {
    refreshAccessToken.mockResolvedValue(false);
    authState.isAuthenticated = false;

    await expect(onRejected(unauthorized({ url: 'api/workflows/' }))).rejects.toBeTruthy();

    expect(apiInstance.request).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith({ name: 'homepage' });
  });

  it('stays put when the refresh only failed to reach the server', async () => {
    refreshAccessToken.mockResolvedValue(false);
    authState.isAuthenticated = true; // store kept the session

    await expect(onRejected(unauthorized({ url: 'api/workflows/' }))).rejects.toBeTruthy();

    expect(router.replace).not.toHaveBeenCalled();
    expect(apiInstance.request).not.toHaveBeenCalled();
  });

  it('never refreshes for a failed login', async () => {
    await expect(onRejected(unauthorized({ url: 'api/token/' }))).rejects.toBeTruthy();

    expect(refreshAccessToken).not.toHaveBeenCalled();
    expect(apiInstance.request).not.toHaveBeenCalled();
  });

  it('never refreshes for a rejected refresh call', async () => {
    await expect(onRejected(unauthorized({ url: 'api/token/refresh/' }))).rejects.toBeTruthy();

    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it('retries only once, so a still-401 replay cannot loop', async () => {
    const config = { url: 'api/workflows/', retriedAfterTokenRefresh: true };

    await expect(onRejected(unauthorized(config))).rejects.toBeTruthy();

    expect(refreshAccessToken).not.toHaveBeenCalled();
    expect(apiInstance.request).not.toHaveBeenCalled();
  });

  it('passes non-401 errors straight through', async () => {
    const error = { response: { status: 500 }, config: { url: 'api/workflows/' } };

    await expect(onRejected(error)).rejects.toBe(error);
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });
});

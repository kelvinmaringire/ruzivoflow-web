import {
  describe, it, expect, vi, beforeEach, afterAll,
} from 'vitest';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { googleLoginUrl, startGoogleLogin } from 'src/utils/socialAuth';

/**
 * The Google button is a plain full-page navigation, so the URL it builds is
 * the whole feature — get it wrong and OAuth fails at Google's redirect-URI
 * check rather than anywhere we can catch it.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' } },
}));

vi.mock('src/boot/axios', () => ({ api }));

const realLocation = window.location;

beforeEach(() => {
  api.defaults.baseURL = 'http://127.0.0.1:8000/';
});

afterAll(() => {
  Object.defineProperty(window, 'location', { value: realLocation, writable: true });
});

describe('googleLoginUrl', () => {
  it('sends the browser back to the JWT bridge once Google is done', () => {
    expect(googleLoginUrl()).toBe(
      'http://localhost:8000/accounts/google/login/?process=login'
      + '&next=%2Fapi%2Faccounts%2Fsocial%2Fjwt-redirect%2F',
    );
  });

  it('rewrites 127.0.0.1 to localhost, the only host Google has registered', () => {
    expect(googleLoginUrl()).toContain('http://localhost:8000/');
    expect(googleLoginUrl()).not.toContain('127.0.0.1');
  });

  it('leaves any other API host alone', () => {
    api.defaults.baseURL = 'https://ruzivoflow.com/';

    expect(googleLoginUrl()).toContain('https://ruzivoflow.com/accounts/google/login/');
  });

  it('does not double up the slash when the base URL has one', () => {
    api.defaults.baseURL = 'https://ruzivoflow.com/';
    const withSlash = googleLoginUrl();

    api.defaults.baseURL = 'https://ruzivoflow.com';
    const withoutSlash = googleLoginUrl();

    expect(withSlash).toBe(withoutSlash);
    expect(withSlash).not.toContain('.com//');
  });

  it('percent-encodes the next path so allauth keeps it in one piece', () => {
    expect(googleLoginUrl()).toContain('next=%2Fapi%2Faccounts%2Fsocial%2Fjwt-redirect%2F');
  });
});

describe('startGoogleLogin', () => {
  it('navigates the whole page to that URL', () => {
    Object.defineProperty(window, 'location', {
      value: { href: 'http://localhost:9000/auth/login' },
      writable: true,
      configurable: true,
    });

    startGoogleLogin();

    expect(window.location.href).toBe(googleLoginUrl());
  });
});

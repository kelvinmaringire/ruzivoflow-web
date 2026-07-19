import { api } from '../boot/axios';

// Where the Django bridge view should send the browser back to once
// allauth finishes the Google OAuth dance (see accounts/views.py
// social_jwt_redirect). Kept relative so it works against any API host.
const JWT_REDIRECT_PATH = '/api/accounts/social/jwt-redirect/';

// Full-page navigation to Google login, one click: no popup, no SDK.
// The API host always matches whatever axios is already configured to
// call (127.0.0.1:8000 locally, ruzivoflow.com in production) - except
// Google only knows about "localhost:8000" as a registered redirect URI,
// not its "127.0.0.1:8000" alias, so that one host is swapped here only
// (the rest of the app keeps using 127.0.0.1 against the same server).
export function googleLoginUrl() {
  const base = api.defaults.baseURL
    .replace(/\/$/, '')
    .replace('127.0.0.1', 'localhost');
  const next = encodeURIComponent(JWT_REDIRECT_PATH);
  return `${base}/accounts/google/login/?process=login&next=${next}`;
}

export function startGoogleLogin() {
  window.location.href = googleLoginUrl();
}

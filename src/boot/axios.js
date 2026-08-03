import { boot } from 'quasar/wrappers';
import axios from 'axios';
import { Platform } from 'quasar';

// Be careful when using SSR for cross-request state pollution
// due to creating a Singleton instance here;
// If any client changes this (global) instance, it might be a
// good idea to move this instance creation inside of the
// "export default () => {}" function below (which runs individually
// for each client)
// Quasar injects process.env.DEV/PROD automatically based on how the app was
// run (npm run dev vs npm run build) - no manual editing needed before a deploy.
const baseURL = process.env.DEV ? 'http://127.0.0.1:8000/' : 'https://ruzivoflow.com/';
const api = axios.create({ baseURL });

/**
 * `api/token/` (login) and `api/token/refresh/` both answer 401 on bad
 * credentials. Retrying either through the refresh flow would be pointless at
 * best and an infinite loop at worst.
 */
function isAuthEndpoint(url) {
  return String(url || '').includes('api/token');
}

export default boot(({ app, router }) => {
  // for use inside Vue files (Options API) through this.$axios and this.$api

  app.config.globalProperties.$axios = axios;
  // ^ ^ ^ this will allow you to use this.$axios (for Vue Options API form)
  //       so you won't necessarily have to import axios in each vue file

  app.config.globalProperties.$api = api;
  // ^ ^ ^ this will allow you to use this.$api (for Vue Options API form)
  //       so you can easily perform requests against your app's API

  // Access tokens live 1 day but the session lasts as long as the refresh
  // token (7 days), so a 401 mid-session usually just means "access token
  // aged out" — swap it for a new one and replay the request, rather than
  // dumping the user back on the login screen mid-task.
  api.interceptors.response.use(
    (response) => response,
    async (error) => {
      const config = error?.config;

      if (
        error?.response?.status !== 401
        || !config
        || config.retriedAfterTokenRefresh
        || isAuthEndpoint(config.url)
      ) {
        return Promise.reject(error);
      }

      // Imported lazily: the store imports this module for `api`, so a static
      // import here would be a cycle. By request time pinia is always active.
      const { useAuthStore } = await import('../stores/auth-store');
      const authStore = useAuthStore();

      const refreshed = await authStore.refreshAccessToken();

      if (!refreshed) {
        // Only bounce to the sign-in screen when the refresh was actually
        // rejected. If it merely failed to reach the server the store keeps
        // the session, and the user stays where they are with a failed
        // request instead of being logged out for going offline.
        if (!authStore.isAuthenticated) {
          router.replace({ name: Platform.is.electron ? 'login' : 'homepage' });
        }
        return Promise.reject(error);
      }

      config.retriedAfterTokenRefresh = true;
      config.headers = {
        ...config.headers,
        Authorization: api.defaults.headers.common.Authorization,
      };

      return api.request(config);
    },
  );
});

export { api };

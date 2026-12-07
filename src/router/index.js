import { route } from 'quasar/wrappers';
import {
  createRouter, createMemoryHistory, createWebHistory, createWebHashHistory,
} from 'vue-router';
import routes from './routes';
import { useAuthStore } from '../stores/auth-store';

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default route((/* { store, ssrContext } */) => {
  const createHistory = process.env.SERVER
    ? createMemoryHistory
    : (process.env.VUE_ROUTER_MODE === 'history' ? createWebHistory : createWebHashHistory);

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(process.env.VUE_ROUTER_BASE),
  });

  Router.beforeEach((to, from, next) => {
    const authStore = useAuthStore();

    // This SPA has no public pages: anything that needs auth falls back to login.
    if (to.matched.some((record) => record.meta.requiresAuth) && !authStore.isAuthenticated) {
      next({ name: 'login' });
      return;
    }

    // Signed-in users have no reason to see the auth pages.
    if (authStore.isAuthenticated && ['login', 'register'].includes(to.name)) {
      next({ name: 'editor-home', replace: true });
      return;
    }

    if (to.name === 'dashboard') {
      next({ name: 'editor-home', replace: true });
      return;
    }

    next();
  });

  // A deploy replaces every hashed chunk file, so a tab left open from before a
  // deploy holds a route table pointing at chunk URLs that no longer exist -
  // lazy-loading a not-yet-visited route then fails silently with no visible
  // recovery (see incident: navigation "stuck" until a manual refresh). Doing
  // one full reload of the intended destination fetches the current index.html
  // and its up-to-date chunk manifest, which resolves it. The sessionStorage
  // guard stops a reload loop if the chunk is genuinely missing for another
  // reason; afterEach clears it so a *later* deploy's staleness is still caught.
  const CHUNK_RELOAD_KEY = 'vf-chunk-reload';
  const isChunkLoadError = (error) => /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i
    .test(error?.message || '');

  Router.onError((error, to) => {
    if (isChunkLoadError(error) && !sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
      window.location.href = to.fullPath;
    }
  });

  Router.afterEach(() => {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  });

  return Router;
});

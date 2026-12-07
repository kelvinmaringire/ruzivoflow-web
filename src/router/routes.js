import { hasValidStoredSession } from '../stores/auth-store';

const authChildren = [
  { path: '', redirect: { name: 'login' } },
  { path: 'login', name: 'login', component: () => import('pages/Auth/LoginPage.vue') },
  { path: 'register', name: 'register', component: () => import('pages/Auth/RegisterPage.vue') },
  { path: 'password-reset', name: 'password_reset', component: () => import('pages/Auth/ForgotPasswordPage.vue') },
  { path: 'social/callback', name: 'social_callback', component: () => import('pages/Auth/SocialAuthCallback.vue') },
];

const dashboardChildren = [
  { path: '', name: 'dashboard', redirect: { name: 'editor-home' } },
  {
    path: 'editor',
    name: 'editor-home',
    component: () => import('pages/Dashboard/Editor/EditorHome.vue'),
  },
  {
    path: 'workflows',
    name: 'workflows',
    component: () => import('pages/Dashboard/Editor/WorkFlows.vue'),
  },
  { path: 'documents', name: 'documents', component: () => import('pages/Dashboard/Files/DocumentsPage.vue') },
  { path: 'editor/:id', name: 'editor', component: () => import('pages/Dashboard/Editor/NodeEditor.vue') },
  { path: 'knowledgebase', redirect: { name: 'documentation' } },
  { path: 'documentation', name: 'documentation', component: () => import('pages/Dashboard/Documentation/DocumentationPage.vue') },
  { path: 'profile', name: 'profile', component: () => import('pages/Dashboard/Profile/ProfilePage.vue') },
  { path: 'billing', name: 'billing', component: () => import('pages/Dashboard/Billing/BillingPage.vue') },
  { path: 'usage', name: 'usage', component: () => import('pages/Dashboard/Usage/UsagePage.vue') },
];

const routes = [
  // The marketing site (homepage, services, pricing, documentation, blog) is
  // served by the Django/Wagtail backend, which mounts this SPA on the two
  // prefixes below. Web and Electron share one route tree: neither has a
  // public landing page here, so "/" is where every launch starts. A stored,
  // still-valid session goes straight to the dashboard rather than making the
  // user sign in again - the same behaviour the access token's lifetime
  // already implies.
  {
    path: '/',
    redirect: () => ({ name: hasValidStoredSession() ? 'editor-home' : 'login' }),
  },
  {
    path: '/auth',
    component: () => import('layouts/AuthenticationLayout.vue'),
    children: authChildren,
  },
  {
    path: '/dashboard',
    component: () => import('layouts/DashboardLayout.vue'),
    meta: { requiresAuth: true },
    children: dashboardChildren,
  },
  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/ErrorNotFound.vue'),
  },
];

export default routes;

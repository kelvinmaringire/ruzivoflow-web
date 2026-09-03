import { Platform } from 'quasar';
import { hasValidStoredSession } from '../stores/auth-store';

const authChildren = [
  { path: 'login', name: 'login', component: () => import('pages/Auth/LoginPage.vue') },
  { path: 'register', name: 'register', component: () => import('pages/Auth/RegisterPage.vue') },
  { path: 'password-reset', name: 'password_reset', component: () => import('pages/Auth/ForgotPasswordPage.vue') },
  { path: 'social/callback', name: 'social_callback', component: () => import('pages/Auth/SocialAuthCallback.vue') },
];

const publicSiteChildren = [
  { path: '', name: 'homepage', component: () => import('pages/IndexPage.vue') },
  { path: 'blog', name: 'blog-index', component: () => import('pages/Blog/BlogPage.vue') },
  { path: 'blog/post/:slug', name: 'blog-post', component: () => import('pages/Blog/BlogDetailPage.vue') },
  { path: 'blog/category/:slug', name: 'blog-category', component: () => import('pages/Blog/CategoryPage.vue') },
  { path: 'blog/tag/:slug', name: 'blog-tag', component: () => import('pages/Blog/TagPage.vue') },
  { path: 'blog/knowledgebase', redirect: { name: 'public-documentation' } },
  { path: 'blog/documentation', redirect: { name: 'public-documentation' } },
  { path: 'knowledgebase', redirect: { name: 'public-documentation' } },
  {
    path: 'documentation',
    name: 'public-documentation',
    component: () => import('pages/Dashboard/Documentation/DocumentationPage.vue'),
  },
  { path: 'services', name: 'services', component: () => import('pages/ServicesPage.vue') },
  { path: 'pricing', name: 'pricing', component: () => import('pages/PricingPage.vue') },
  { path: 'privacy-policy', name: 'privacy-policy', component: () => import('pages/PrivacyPolicyPage.vue') },
  { path: 'terms-of-service', name: 'terms-of-service', component: () => import('pages/TermsOfServicePage.vue') },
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

/** /dashboard is identical on both platforms — a single object reused in both route trees. */
const dashboardRoutes = {
  path: '/dashboard',
  component: () => import('layouts/DashboardLayout.vue'),
  meta: { requiresAuth: true },
  children: dashboardChildren,
};

/** /auth shares its children on both platforms; only the wrapping layout differs. */
function authRoute(layoutComponent) {
  return {
    path: '/auth',
    component: layoutComponent,
    children: authChildren,
  };
}

const catchAll = {
  path: '/:catchAll(.*)*',
  component: () => import('pages/ErrorNotFound.vue'),
};

const webRoutes = [
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: publicSiteChildren,
  },
  authRoute(() => import('layouts/AuthenticationLayout.vue')),
  dashboardRoutes,
  catchAll,
];

const electronDocumentationChildren = publicSiteChildren.filter(
  (route) => route.name === 'public-documentation',
);

const electronRoutes = [
  {
    path: '/',
    component: () => import('layouts/ElectronLayout.vue'),
    children: [
      // The desktop app has no public landing page, so "/" is where every
      // launch starts. Sending it straight to `login` unconditionally meant a
      // stored, still-valid session was ignored and the user had to sign in
      // again on every restart — the browser keeps you signed in for the
      // access token's full lifetime, and the app now matches that.
      {
        path: '',
        redirect: () => ({ name: hasValidStoredSession() ? 'editor-home' : 'login' }),
      },
      { path: 'privacy-policy', name: 'privacy-policy', component: () => import('pages/PrivacyPolicyPage.vue') },
      { path: 'terms-of-service', name: 'terms-of-service', component: () => import('pages/TermsOfServicePage.vue') },
    ],
  },
  {
    path: '/blog',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'blog-index', component: () => import('pages/Blog/BlogPage.vue') },
      { path: 'post/:slug', name: 'blog-post', component: () => import('pages/Blog/BlogDetailPage.vue') },
      { path: 'category/:slug', name: 'blog-category', component: () => import('pages/Blog/CategoryPage.vue') },
      { path: 'tag/:slug', name: 'blog-tag', component: () => import('pages/Blog/TagPage.vue') },
      { path: 'knowledgebase', redirect: { name: 'public-documentation' } },
      { path: 'documentation', redirect: { name: 'public-documentation' } },
    ],
  },
  {
    path: '/knowledgebase',
    redirect: { name: 'public-documentation' },
  },
  {
    path: '/documentation',
    component: () => import('layouts/MainLayout.vue'),
    children: electronDocumentationChildren.map((route) => ({
      ...route,
      path: '',
    })),
  },
  authRoute(() => import('layouts/ElectronLayout.vue')),
  dashboardRoutes,
  catchAll,
];

export default Platform.is.electron ? electronRoutes : webRoutes;

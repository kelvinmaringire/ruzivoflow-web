import { Platform } from 'quasar';

const authChildren = [
  { path: 'login', name: 'login', component: () => import('pages/Auth/LoginPage.vue') },
  { path: 'register', name: 'register', component: () => import('pages/Auth/RegisterPage.vue') },
  { path: 'password-reset', name: 'password_reset', component: () => import('pages/Auth/ForgotPasswordPage.vue') },
];

const blogRoutes = {
  path: '/blog',
  component: () => import('layouts/BlogLayout.vue'),
  children: [
    { path: '', name: 'blog-index', component: () => import('pages/Blog/BlogPage.vue') },
    { path: 'post/:slug', name: 'blog-post', component: () => import('pages/Blog/BlogDetailPage.vue') },
    { path: 'category/:slug', name: 'blog-category', component: () => import('pages/Blog/CategoryPage.vue') },
    { path: 'tag/:slug', name: 'blog-tag', component: () => import('pages/Blog/TagPage.vue') },
    {
      path: 'knowledgebase',
      name: 'blog-knowledgebase',
      component: () => import('pages/Dashboard/Knowledgebase/KnowledgebasePage.vue'),
    },
  ],
};

const dashboardChildren = [
  { path: '', name: 'dashboard', component: () => import('pages/Dashboard/IndexPage.vue') },
  { path: 'editor', name: 'workflows', component: () => import('pages/Dashboard/Editor/WorkFlows.vue') },
  { path: 'documents', name: 'documents', component: () => import('pages/Dashboard/Files/DocumentsPage.vue') },
  { path: 'editor/:id', name: 'editor', component: () => import('pages/Dashboard/Editor/NodeEditor.vue') },
  { path: 'knowledgebase', name: 'knowledgebase', component: () => import('pages/Dashboard/Knowledgebase/KnowledgebasePage.vue') },
  { path: 'profile', name: 'profile', component: () => import('pages/Dashboard/Profile/ProfilePage.vue') },
];

const dashboardRoutesWeb = {
  path: '/dashboard',
  component: () => import('layouts/DashboardLayout.vue'),
  meta: { requiresAuth: true },
  children: dashboardChildren,
};

const dashboardRoutesElectron = {
  path: '/dashboard',
  component: () => import('layouts/ElectronLayout.vue'),
  meta: { requiresAuth: true },
  children: dashboardChildren,
};

const catchAll = {
  path: '/:catchAll(.*)*',
  component: () => import('pages/ErrorNotFound.vue'),
};

const webRoutes = [
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'homepage', component: () => import('pages/IndexPage.vue') },
      { path: 'privacy-policy', name: 'privacy-policy', component: () => import('pages/PrivacyPolicyPage.vue') },
      { path: 'terms-of-service', name: 'terms-of-service', component: () => import('pages/TermsOfServicePage.vue') },
    ],
  },
  {
    path: '/auth',
    component: () => import('layouts/AuthenticationLayout.vue'),
    children: authChildren,
  },
  blogRoutes,
  dashboardRoutesWeb,
  catchAll,
];

const electronRoutes = [
  {
    path: '/',
    component: () => import('layouts/ElectronLayout.vue'),
    children: [
      { path: '', redirect: { name: 'login' } },
      { path: 'privacy-policy', name: 'privacy-policy', component: () => import('pages/PrivacyPolicyPage.vue') },
      { path: 'terms-of-service', name: 'terms-of-service', component: () => import('pages/TermsOfServicePage.vue') },
    ],
  },
  {
    path: '/auth',
    component: () => import('layouts/ElectronLayout.vue'),
    children: authChildren,
  },
  blogRoutes,
  dashboardRoutesElectron,
  catchAll,
];

export default Platform.is.electron ? electronRoutes : webRoutes;

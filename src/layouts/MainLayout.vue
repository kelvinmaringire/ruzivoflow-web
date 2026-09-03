<template>
  <q-layout view="lHh Lpr lff" class="landing-bg">
    <!-- Header -->
    <q-header
      class="main-header"
      :class="{
        'main-header--seamless': isHomePage && !headerSolid,
        'main-header--dash': !isHomePage && !headerSolid,
        'main-header--solid': headerSolid,
      }"
    >
      <q-toolbar>
        <q-toolbar-title>
          <router-link class="logo-link" :to="homeRoute" aria-label="Homepage">
            <q-img style="width: 300px" src="../assets/logo/logo.png" alt="Ruzivoflow" />
          </router-link>
        </q-toolbar-title>

        <template v-if="!isOffline">
          <div class="gt-sm header-nav">
            <q-btn
              v-if="showHomeNav"
              flat
              rounded
              label="Home"
              class="nav-btn"
              :class="{ 'nav-active': isNavActive('homepage') }"
              icon="home"
              :to="homeRoute"
            />

            <q-btn
              flat
              rounded
              label="Services"
              :to="{ name: 'services' }"
              class="nav-btn"
              :class="{ 'nav-active': isNavActive('services') }"
              icon="design_services"
            />

            <q-btn
              flat
              rounded
              label="Pricing"
              :to="{ name: 'pricing' }"
              class="nav-btn"
              :class="{ 'nav-active': isNavActive('pricing') }"
              icon="payments"
            />

            <q-btn
              flat
              rounded
              label="Documentation"
              :to="{ name: 'public-documentation' }"
              class="nav-btn"
              :class="{ 'nav-active': isNavActive('public-documentation') }"
              icon="school"
            />

            <q-btn
              flat
              rounded
              label="Blog"
              :to="{ name: 'blog-index' }"
              class="nav-btn"
              :class="{ 'nav-active': isNavActive('blog') }"
              icon="article"
            />

            <q-btn
              unelevated
              rounded
              label="Login"
              :to="{ name: 'login' }"
              class="nav-btn nav-cta"
              :class="{ 'nav-active': isNavActive('login') }"
              icon="login"
              v-if="!isAuthenticated"
            />

            <q-btn
              flat
              rounded
              label="Dashboard"
              class="nav-btn nav-dashboard"
              :class="{ 'nav-active': isNavActive('dashboard') }"
              :to="{ name: 'dashboard' }"
              icon="dashboard"
              v-if="isAuthenticated"
            />
          </div>

          <div class="lt-md">
            <q-btn flat dense round icon="menu" aria-label="Menu" @click="toggleLeftDrawer" />
          </div>
        </template>
      </q-toolbar>
    </q-header>

    <!-- Left Drawer -->
    <q-drawer v-if="!isOffline" v-model="leftDrawerOpen" :width="260" bordered class="app-drawer">
      <q-toolbar-title>
        <router-link class="logo-link" :to="homeRoute" aria-label="Homepage">
          <q-img style="width: 200px" src="../assets/logo/logo.png" alt="Ruzivoflow" />
        </router-link>
      </q-toolbar-title>

      <q-list class="q-mt-md drawer-list">
        <q-item
          v-if="showHomeNav"
          clickable
          v-ripple
          class="drawer-item"
          :class="{ 'drawer-active': isNavActive('homepage') }"
          :to="homeRoute"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="home" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Home</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :class="{ 'drawer-active': isNavActive('services') }"
          :to="{ name: 'services' }"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="design_services" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Services</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :class="{ 'drawer-active': isNavActive('pricing') }"
          :to="{ name: 'pricing' }"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="payments" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Pricing</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :class="{ 'drawer-active': isNavActive('public-documentation') }"
          :to="{ name: 'public-documentation' }"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="school" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Documentation</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          class="drawer-item"
          :class="{ 'drawer-active': isNavActive('blog') }"
          :to="{ name: 'blog-index' }"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="article" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Blog</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          v-if="!isAuthenticated"
          clickable
          v-ripple
          class="drawer-item drawer-item--cta"
          :class="{ 'drawer-active': isNavActive('login') }"
          :to="{ name: 'login' }"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="login" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Login</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          v-if="isAuthenticated"
          clickable
          v-ripple
          class="drawer-item drawer-item--dashboard"
          :class="{ 'drawer-active': isNavActive('dashboard') }"
          :to="{ name: 'dashboard' }"
          @click="leftDrawerOpen = false"
        >
          <q-item-section avatar>
            <q-icon name="dashboard" />
          </q-item-section>
          <q-item-section>
            <q-item-label>Dashboard</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-drawer>

    <!-- Main Content -->
    <q-page-container>
      <router-view />
    </q-page-container>

    <!-- Footer -->
    <AppFooter v-if="showFooter" />
  </q-layout>
</template>

<script setup>
import {
  ref, computed, onMounted, onBeforeUnmount, nextTick,
} from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Platform } from 'quasar';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/auth-store';
import { useHomePageStore } from '../stores/homepage-store';
import AppFooter from '../components/LandingPage/AppFooter.vue';

const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);

const homePageStore = useHomePageStore();
const { isOffline } = storeToRefs(homePageStore);

const leftDrawerOpen = ref(false);
const router = useRouter();
const route = useRoute();

const isHomePage = computed(() => route.name === 'homepage');

const showFooter = computed(() => (
  !isOffline.value && route.name !== 'public-documentation'
));

const homeRoute = computed(() => (
  Platform.is.electron ? { name: 'login' } : { name: 'homepage' }
));

const showHomeNav = computed(() => !Platform.is.electron);

const navActiveGroups = {
  homepage: ['homepage'],
  services: ['services'],
  pricing: ['pricing'],
  'public-documentation': ['public-documentation'],
  blog: ['blog-index', 'blog-post', 'blog-category', 'blog-tag'],
  login: ['login', 'register', 'password_reset'],
  dashboard: [
    'dashboard',
    'editor-home',
    'editor',
    'workflows',
    'documents',
    'documentation',
    'profile',
  ],
};

function isNavActive(group) {
  const { name } = route;
  if (!name) return false;
  return (navActiveGroups[group] || []).includes(String(name));
}

/** Pixels scrolled before header becomes opaque. */
const HEADER_SOLID_AFTER_PX = 12;

const headerSolid = ref(false);

function getScrollY() {
  return (
    window.scrollY
    || document.documentElement.scrollTop
    || document.scrollingElement?.scrollTop
    || 0
  );
}

function updateHeaderSolid() {
  headerSolid.value = getScrollY() > HEADER_SOLID_AFTER_PX;
}

function scrollToTop() {
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
}

const toggleLeftDrawer = () => {
  leftDrawerOpen.value = !leftDrawerOpen.value;
};

router.afterEach(() => {
  scrollToTop();
  nextTick(() => updateHeaderSolid());
});

onMounted(() => {
  updateHeaderSolid();
  window.addEventListener('scroll', updateHeaderSolid, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateHeaderSolid);
});
</script>

<style scoped>
.landing-bg {
  background: radial-gradient(1200px 600px at 15% 0%, rgba(255, 152, 0, 0.14), transparent 55%),
    radial-gradient(900px 520px at 85% 20%, rgba(0, 188, 212, 0.12), transparent 60%),
    #0b0f17;
}

.main-header {
  background: transparent !important;
  box-shadow: none;
  transition: background-color 0.28s ease, box-shadow 0.28s ease, border-color 0.28s ease;
}

.main-header--dash {
  background: rgba(11, 15, 23, 0.25) !important;
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.main-header--solid {
  background: #0b0f17 !important;
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.35);
  border-bottom: 1px solid transparent;
}

.logo-link {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  text-decoration: none;
}

.header-nav {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.nav-btn {
  color: rgba(255, 255, 255, 0.86);
  letter-spacing: 0.2px;
  text-transform: none;
  font-weight: 600;
}

.nav-btn :deep(.q-icon) {
  color: currentColor;
  opacity: 0.9;
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.nav-btn:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 2px;
}

.nav-active {
  color: #ffb74d !important;
  background: transparent !important;
  font-weight: 750;
}

.nav-active :deep(.q-icon) {
  color: #ffb74d !important;
  opacity: 1;
}

.nav-dashboard {
  color: #26a69a;
}

.nav-dashboard :deep(.q-icon) {
  color: #26a69a;
}

.nav-dashboard:hover {
  background: rgba(38, 166, 154, 0.12);
}

.nav-dashboard.nav-active {
  color: #4db6ac !important;
  background: transparent !important;
}

.nav-dashboard.nav-active :deep(.q-icon) {
  color: #4db6ac !important;
}

.nav-cta {
  background: #ff9800;
  color: #1b1b1b;
}

.nav-cta:hover {
  background: #ffa726;
}

.nav-cta.nav-active {
  background: #ff9800 !important;
  color: #0b0f17 !important;
  box-shadow: none;
}

.app-drawer {
  background: #0b0f17;
  color: rgba(255, 255, 255, 0.86);
}

.drawer-list {
  padding: 8px 10px 14px;
}

.drawer-item {
  border-radius: 14px;
  margin: 6px 0;
  padding: 10px 10px;
  color: rgba(255, 255, 255, 0.82);
}

.drawer-item :deep(.q-icon) {
  color: rgba(255, 255, 255, 0.78);
}

.drawer-item:hover {
  background: rgba(255, 255, 255, 0.06);
}

.drawer-active {
  background: transparent !important;
  border: none;
  color: #ffb74d !important;
}

.drawer-active :deep(.q-icon) {
  color: #ffb74d !important;
}

.drawer-active :deep(.q-item__label) {
  color: #ffb74d !important;
  font-weight: 750;
}

.drawer-item--cta {
  background: rgba(255, 152, 0, 0.16);
  border: 1px solid rgba(255, 152, 0, 0.28);
  color: #ffb74d;
}

.drawer-item--cta :deep(.q-icon) {
  color: #ffb74d;
}

.drawer-item--cta:hover {
  background: rgba(255, 152, 0, 0.22);
}

.drawer-item--cta.drawer-active {
  background: transparent !important;
  border: none;
  color: #ffb74d !important;
}

.drawer-item--dashboard {
  color: #4db6ac;
}

.drawer-item--dashboard :deep(.q-icon) {
  color: #26a69a;
}

.drawer-item--dashboard:hover {
  background: rgba(38, 166, 154, 0.12);
}

.drawer-item--dashboard.drawer-active {
  background: transparent !important;
  border: none;
  color: #4db6ac !important;
}

.drawer-item--dashboard.drawer-active :deep(.q-icon),
.drawer-item--dashboard.drawer-active :deep(.q-item__label) {
  color: #4db6ac !important;
}
</style>

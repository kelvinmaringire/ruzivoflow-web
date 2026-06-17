<template>
  <q-layout view="hHh LpR fff" class="dashboard-bg">
    <q-header class="dash-header" :class="{ 'dash-header--solid': headerSolid }">
      <q-toolbar class="dash-toolbar">
        <q-btn
          dense
          flat
          round
          icon="menu"
          aria-label="Menu"
          class="dash-icon-btn"
          @click="toggleLeftDrawer"
        />

        <q-toolbar-title class="dash-title">
          <div class="row items-center no-wrap">
            <q-img class="dash-logo" src="../assets/logo/logo.png" />
          </div>
        </q-toolbar-title>

        <div class="row items-center no-wrap q-gutter-xs">
          <q-btn
            flat
            rounded
            icon="home"
            label="Home"
            class="dash-action-btn gt-xs"
            :to="publicHomeRoute"
          />

          <q-btn
            flat
            dense
            round
            icon="home"
            class="dash-icon-btn lt-sm"
            :to="publicHomeRoute"
          >
            <q-tooltip class="bg-primary">Homepage</q-tooltip>
          </q-btn>

          <q-btn-dropdown
            flat
            rounded
            class="dash-action-btn"
            dropdown-icon="expand_more"
            no-caps
            label="Account"
          >
            <q-list class="dash-menu">
              <q-item clickable v-close-popup :to="publicHomeRoute">
                <q-item-section avatar><q-icon name="public" /></q-item-section>
                <q-item-section>Homepage</q-item-section>
              </q-item>
              <q-separator />
              <q-item clickable v-close-popup @click="logout()">
                <q-item-section avatar><q-icon name="power_settings_new" color="negative" />
                </q-item-section>
                <q-item-section class="text-negative">Logout</q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
        </div>
      </q-toolbar>
    </q-header>

    <q-drawer
      v-model="leftDrawerOpen"
      show-if-above
      bordered
      :width="180"
      class="dash-drawer"
    >
      <div class="dash-drawer__top lt-md">
        <div class="row items-center justify-end no-wrap">
          <q-btn
            flat
            dense
            round
            icon="close"
            class="dash-icon-btn"
            @click="leftDrawerOpen = false"
          />
        </div>
      </div>

      <q-scroll-area class="dash-drawer__scroll">
        <q-list class="dash-nav">
          <template v-for="(menuItem, index) in menuList" :key="index">
            <q-item
              clickable
              v-ripple
              class="dash-nav__item"
              :active="isMenuItemActive(menuItem)"
              active-class="dash-nav__item--active"
              :to="{ name: menuItem.path }"
              @click="onNavClick"
            >
              <q-item-section avatar>
                <q-icon :name="menuItem.icon" />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ menuItem.label }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-separator v-if="menuItem.separator" :key="'sep' + index" class="dash-sep" />
          </template>
        </q-list>

        <div class="q-px-md q-py-sm">
          <q-btn
            unelevated
            rounded
            class="dash-logout full-width"
            icon="power_settings_new"
            label="Logout"
            color="negative"
            @click="logout()"
          />
        </div>
      </q-scroll-area>
    </q-drawer>

    <q-page-container class="dash-page">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import {
  ref, onMounted, onBeforeUnmount, computed,
} from 'vue';
import { useRouter } from 'vue-router';
import { Platform } from 'quasar';
import { useAuthStore } from '../stores/auth-store';
import { useEditorStore } from '../stores/editor-store';
import { useDashboardNav } from '../composables/use-dashboard-nav';

const authStore = useAuthStore();
const editorStore = useEditorStore();
const router = useRouter();
const { menuList, isMenuItemActive } = useDashboardNav();

/** Marketing site home on web; desktop app has no landing page. */
const publicHomeRoute = computed(() => (Platform.is.electron ? { name: 'dashboard' } : { name: 'homepage' }));

const leftDrawerOpen = ref(false);
function toggleLeftDrawer() {
  leftDrawerOpen.value = !leftDrawerOpen.value;
}

function logout() {
  authStore.logout();
  void editorStore.fetchWorkflows();
  router.push(Platform.is.electron ? { name: 'login' } : { name: 'homepage' });
}

function onNavClick() {
  // On mobile, close the overlay drawer after navigation.
  if (window?.innerWidth && window.innerWidth < 1024) {
    leftDrawerOpen.value = false;
  }
}

/** Pixels scrolled before header gets an opaque dark bar. */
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

onMounted(() => {
  updateHeaderSolid();
  window.addEventListener('scroll', updateHeaderSolid, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateHeaderSolid);
});

</script>

<style scoped>
.dashboard-bg {
  background: radial-gradient(1200px 600px at 12% 0%, rgba(255, 152, 0, 0.10), transparent 55%),
    radial-gradient(900px 520px at 88% 18%, rgba(0, 188, 212, 0.10), transparent 60%),
    #0b0f17;
}

.dash-header {
  background: rgba(11, 15, 23, 0.25);
  backdrop-filter: blur(10px);
  box-shadow: none;
  transition: background-color 0.22s ease, box-shadow 0.22s ease;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.dash-header--solid {
  background: #0b0f17;
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.35);
}

.dash-toolbar {
  min-height: 64px;
}

.dash-title {
  padding: 0;
  min-width: 0;
}

.dash-logo {
  width: 220px;
  max-width: 60vw;
}

.dash-icon-btn {
  color: rgba(255, 255, 255, 0.88);
}

.dash-action-btn {
  color: rgba(255, 255, 255, 0.86);
  text-transform: none;
  font-weight: 650;
  letter-spacing: 0.2px;
}

.dash-action-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.dash-menu {
  min-width: 220px;
}

.dash-drawer {
  background: rgba(11, 15, 23, 0.92);
  color: rgba(255, 255, 255, 0.86);
}

.dash-drawer__scroll {
  height: 100%;
}

.dash-nav {
  padding: 10px 8px 6px;
}

.dash-nav__item {
  border-radius: 12px;
  margin: 4px 0;
  padding: 8px 8px;
  color: rgba(255, 255, 255, 0.82);
  min-height: 40px;
}

.dash-nav__item :deep(.q-item__section--avatar) {
  min-width: 28px;
  padding-right: 6px;
}

.dash-nav__item :deep(.q-item__section--main) {
  padding-left: 0;
}

.dash-nav__item :deep(.q-item__label) {
  line-height: 1.5;
}

.dash-nav__item :deep(.q-icon) {
  color: rgba(255, 255, 255, 0.78);
}

.dash-nav__item:hover {
  background: rgba(255, 255, 255, 0.06);
}

.dash-nav__item--active {
  background: rgba(255, 152, 0, 0.14);
  border: 1px solid rgba(255, 152, 0, 0.25);
  color: rgba(255, 255, 255, 0.92);
}

.dash-nav__item--active :deep(.q-icon) {
  color: rgba(255, 152, 0, 0.95);
}

.dash-sep {
  opacity: 0.18;
  margin: 10px 6px;
}

.dash-logout {
  font-weight: 700;
  text-transform: none;
}

.dash-page {
  padding: 14px;
}

@media (max-width: 599px) {
  .dash-page {
    padding: 10px;
  }
}
</style>

<template>
  <q-layout view="hHh Lpr lFf" class="dashboard-bg dash-app">
    <q-header elevated class="dash-header">
      <q-toolbar class="dash-toolbar">
        <router-link
          class="dash-logo-link"
          :to="publicHomeRoute"
          aria-label="Homepage"
        >
          <q-img class="dash-logo" src="../assets/logo/logo.png" />
        </router-link>

        <WorkflowSwitcher
          v-if="hasWorkflows && route.name !== 'workflows'"
          class="q-ml-sm"
        />

        <q-space />

        <div class="row items-center no-wrap dash-header-actions">
          <q-btn
            v-for="item in headerNav"
            :key="item.path"
            flat
            dense
            no-caps
            class="dash-action-btn gt-xs"
            :class="{ 'dash-action-btn--active': isMenuItemActive(item) }"
            :icon="item.icon"
            :label="item.label"
            :to="{ name: item.path }"
          />

          <q-btn
            v-for="item in headerNav"
            :key="`m-${item.path}`"
            flat
            dense
            class="dash-icon-btn lt-sm"
            :class="{ 'dash-action-btn--active': isMenuItemActive(item) }"
            :icon="item.icon"
            :to="{ name: item.path }"
            :aria-label="item.label"
          >
            <q-tooltip>{{ item.label }}</q-tooltip>
          </q-btn>

          <q-btn-dropdown
            flat
            dense
            no-caps
            class="dash-action-btn dash-account-btn"
            :class="{ 'dash-action-btn--active': isAccountActive }"
            icon="account_circle"
            dropdown-icon="expand_more"
            aria-label="Account"
            content-class="dash-account-menu"
            menu-anchor="bottom end"
            menu-self="top end"
          >
            <!-- Label/chevron drop out under 600px so the button stays on
                 screen next to the workflow switcher. -->
            <template #label>
              <span class="gt-xs">Account</span>
            </template>

            <div class="dash-account-menu__inner">
              <div class="dash-account-menu__header">
                <div class="dash-account-menu__avatar" aria-hidden="true">
                  <q-icon name="account_circle" size="28px" />
                </div>
                <div class="dash-account-menu__meta">
                  <div class="dash-account-menu__title">Account</div>
                  <div class="dash-account-menu__subtitle">
                    {{ accountSubtitle }}
                  </div>
                </div>
              </div>

              <q-list class="dash-account-menu__list" dense padding>
                <q-item
                  v-close-popup
                  clickable
                  class="dash-account-menu__item"
                  :to="{ name: 'profile' }"
                >
                  <q-item-section avatar>
                    <q-icon name="person" />
                  </q-item-section>
                  <q-item-section>Profile</q-item-section>
                </q-item>

                <q-item
                  v-close-popup
                  clickable
                  class="dash-account-menu__item"
                  :to="{ name: 'billing' }"
                >
                  <q-item-section avatar>
                    <q-icon name="credit_card" />
                  </q-item-section>
                  <q-item-section>Billing</q-item-section>
                </q-item>

                <q-item
                  v-close-popup
                  clickable
                  class="dash-account-menu__item"
                  :to="{ name: 'usage' }"
                >
                  <q-item-section avatar>
                    <q-icon name="insights" />
                  </q-item-section>
                  <q-item-section>Usage</q-item-section>
                </q-item>

                <q-item
                  v-if="showHomepageLink"
                  v-close-popup
                  clickable
                  class="dash-account-menu__item"
                  :to="publicHomeRoute"
                >
                  <q-item-section avatar>
                    <q-icon name="home" />
                  </q-item-section>
                  <q-item-section>Homepage</q-item-section>
                </q-item>
              </q-list>

              <div class="dash-account-menu__footer">
                <q-item
                  v-close-popup
                  clickable
                  class="dash-account-menu__item dash-account-menu__item--logout"
                  @click="logout()"
                >
                  <q-item-section avatar>
                    <q-icon name="logout" />
                  </q-item-section>
                  <q-item-section>Logout</q-item-section>
                </q-item>
              </div>
            </div>
          </q-btn-dropdown>
        </div>
      </q-toolbar>
    </q-header>

    <q-page-container
      class="dash-page"
      :class="{ 'dash-page--editor': isEditorRoute }"
    >
      <router-view :key="routerViewKey" />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Platform } from 'quasar';
import { storeToRefs } from 'pinia';
import { useAuthStore } from '../stores/auth-store';
import { useEditorStore } from '../stores/editor-store';
import { useDashboardNav } from '../composables/use-dashboard-nav';
import WorkflowSwitcher from '../components/Editor/NodeEditor/WorkflowSwitcher.vue';

const authStore = useAuthStore();
const editorStore = useEditorStore();
const { workflows } = storeToRefs(editorStore);
const router = useRouter();
const route = useRoute();
const { menuList, isMenuItemActive } = useDashboardNav();

const hasWorkflows = computed(() => (workflows.value?.length || 0) > 0);

const publicHomeRoute = computed(() => (
  Platform.is.electron ? { name: 'editor-home' } : { name: 'homepage' }
));

// The desktop app has no public marketing site, so a "Homepage" entry there
// just pointed back at the node editor the header already links to.
const showHomepageLink = computed(() => !Platform.is.electron);

const accountSubtitle = computed(() => {
  const { profile } = authStore;
  const { email, username } = profile || {};
  if (email || username) return String(email || username);
  return 'Manage your session';
});

const headerNav = computed(() => menuList.filter((item) => {
  if (item.path === 'profile') return false;
  if (item.path === 'editor-home' && !hasWorkflows.value) return false;
  return true;
}));

const isEditorRoute = computed(() => (
  route.name === 'editor' || route.name === 'editor-home'
));

/** Remount editor when workflow id changes (same as Open editor from Workflows). */
const routerViewKey = computed(() => {
  if (route.name === 'editor') {
    return `editor-${route.params.id ?? ''}`;
  }
  return String(route.fullPath || route.name || '');
});

const accountRouteNames = new Set(['profile', 'billing', 'usage']);

const isAccountActive = computed(() => (
  accountRouteNames.has(String(route.name || ''))
));

function logout() {
  authStore.logout();
  editorStore.clearUserData();
  router.push(Platform.is.electron ? { name: 'login' } : { name: 'homepage' });
}

onMounted(() => {
  void editorStore.fetchWorkflows();
});
</script>

<style scoped>
.dash-app {
  min-height: 100vh;
}

.dashboard-bg {
  background: radial-gradient(1200px 600px at 12% 0%, rgba(255, 152, 0, 0.10), transparent 55%),
    radial-gradient(900px 520px at 88% 18%, rgba(0, 188, 212, 0.10), transparent 60%),
    #0b0f17;
}

.dash-header {
  background: #0b0f17;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.35);
}

.dash-toolbar {
  min-height: 52px;
  padding-left: 10px;
  padding-right: 10px;
  gap: 6px;
}

.dash-logo-link {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
  flex-shrink: 0;
}

.dash-logo {
  width: 150px;
  max-width: 28vw;
}

.dash-header-actions {
  gap: 2px;
  /* Never give up width to the workflow switcher — the account menu (and its
     Logout entry) has to stay reachable on narrow screens. */
  flex-shrink: 0;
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

.dash-action-btn:hover,
.dash-icon-btn:hover {
  color: #ffb74d;
  background: transparent;
}

.dash-action-btn--active {
  color: #ff9800;
  background: transparent;
}

.dash-action-btn--active:hover {
  color: #ffb74d;
  background: transparent;
}

.dash-page {
  padding: 14px;
}

.dash-page--editor {
  padding: 0;
}

@media (max-width: 599px) {
  .dash-page {
    padding: 10px;
  }

  .dash-page--editor {
    padding: 0;
  }

  .dash-logo {
    width: 110px;
    max-width: 22vw;
  }

  .dash-account-btn :deep(.q-btn-dropdown__arrow) {
    display: none;
  }
}
</style>

<!-- Menu is teleported to body — keep styles global for content-class -->
<style>
.dash-account-menu {
  background: transparent !important;
  box-shadow: none !important;
  border: 0 !important;
  padding: 0 !important;
}

.dash-account-menu .q-menu__content,
.dash-account-menu.q-menu {
  background: transparent !important;
  box-shadow: none !important;
}

.dash-account-menu__inner {
  min-width: 248px;
  max-width: min(92vw, 300px);
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(420px 180px at 0% 0%, rgba(255, 152, 0, 0.14), transparent 60%),
    radial-gradient(360px 160px at 100% 100%, rgba(0, 188, 212, 0.10), transparent 55%),
    #121826;
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 152, 0, 0.06);
  color: rgba(255, 255, 255, 0.90);
}

.dash-account-menu__header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 14px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.dash-account-menu__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.22);
  flex-shrink: 0;
}

.dash-account-menu__title {
  font-size: 0.92rem;
  font-weight: 650;
  letter-spacing: 0.2px;
  color: rgba(255, 255, 255, 0.94);
  line-height: 1.2;
}

.dash-account-menu__subtitle {
  margin-top: 2px;
  font-size: 0.75rem;
  color: rgba(226, 232, 240, 0.62);
  line-height: 1.3;
  word-break: break-word;
}

.dash-account-menu__list {
  padding: 6px !important;
}

.dash-account-menu__footer {
  padding: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.18);
}

.dash-account-menu__item {
  border-radius: 8px;
  min-height: 44px;
  color: rgba(255, 255, 255, 0.88);
}

.dash-account-menu__item .q-icon {
  color: rgba(255, 255, 255, 0.72);
}

.dash-account-menu__item:hover,
.dash-account-menu__item:focus {
  background: rgba(255, 152, 0, 0.12) !important;
  color: #ffb74d;
}

.dash-account-menu__item:hover .q-icon,
.dash-account-menu__item:focus .q-icon {
  color: #ffb74d;
}

.dash-account-menu__item--logout {
  color: rgba(255, 171, 171, 0.92);
}

.dash-account-menu__item--logout .q-icon {
  color: rgba(255, 138, 128, 0.92);
}

.dash-account-menu__item--logout:hover,
.dash-account-menu__item--logout:focus {
  background: rgba(193, 0, 21, 0.16) !important;
  color: #ff8a80;
}

.dash-account-menu__item--logout:hover .q-icon,
.dash-account-menu__item--logout:focus .q-icon {
  color: #ff8a80;
}
</style>

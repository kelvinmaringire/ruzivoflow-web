<template>
  <q-layout>
    <!-- Loading overlay with spinner -->
    <q-inner-loading :showing="isLoading" color="primary">
      <q-spinner-gears size="50px" />
      <p class="text-primary q-mt-sm">Loading application data...</p>
    </q-inner-loading>

    <!-- Main content - only shown when loading is complete -->
    <router-view v-if="!isLoading" />
  </q-layout>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import { useHomePageStore } from './stores/homepage-store';
import { useAuthStore } from './stores/auth-store';
import { useEditorStore } from './stores/editor-store';
import { useContentapiStore } from './stores/contentapi-store';
import { usePricingStore } from './stores/pricing-store';
import { useBlogStore } from './stores/blog-store';
import { useFooterStore } from './stores/footer-store';

const $q = useQuasar();
const route = useRoute();
const homepageStore = useHomePageStore();
const authStore = useAuthStore();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();
const pricingStore = usePricingStore();
const blogStore = useBlogStore();
const footerStore = useFooterStore();

const isLoading = ref(true);

useMeta({
  titleTemplate: (title) => (title ? `${title} | Ruzivoflow` : 'Ruzivoflow'),
  meta: {
    description: {
      name: 'description',
      content:
        'Ruzivoflow is a visual node editor for data workflows — import, clean, transform, '
        + 'analyze, and visualize data without writing boilerplate code.',
    },
    keywords: {
      name: 'keywords',
      content: 'data workflow, node editor, data visualization, no-code data pipeline, data automation, ETL, machine learning',
    },
  },
});

defineOptions({
  name: 'App',
});

function isNodeEditorRoute() {
  return route.name === 'editor';
}

function syncTawkToVisibility() {
  const api = window.Tawk_API;
  if (!api || typeof api.hideWidget !== 'function' || typeof api.showWidget !== 'function') {
    return;
  }
  if (isNodeEditorRoute()) {
    api.hideWidget();
  } else {
    api.showWidget();
  }
}

function loadTawkTo() {
  const scriptId = 'tawkto-widget';
  if (document.getElementById(scriptId)) {
    syncTawkToVisibility();
    return;
  }

  window.Tawk_API = window.Tawk_API || {};
  const priorOnLoad = window.Tawk_API.onLoad;
  window.Tawk_API.onLoad = function onTawkLoad() {
    if (typeof priorOnLoad === 'function') priorOnLoad();
    syncTawkToVisibility();
  };
  window.Tawk_LoadStart = new Date();

  const s1 = document.createElement('script');
  s1.id = scriptId;
  s1.async = true;
  s1.src = 'https://embed.tawk.to/69ef786dfac2aa1c33941ce2/1jn7msrj6';
  s1.charset = 'UTF-8';
  // No `crossorigin` attribute: Tawk's embed script isn't served with
  // Access-Control-Allow-Origin, so requesting it in CORS mode makes the
  // browser reject the whole script load (this was silently breaking the
  // widget in production - it's meant to load as a classic same-origin-less
  // script, same as Tawk's own official embed snippet).

  const s0 = document.getElementsByTagName('script')[0];
  (s0?.parentNode || document.head || document.body).insertBefore(s1, s0 || null);
}

watch(() => route.name, () => {
  syncTawkToVisibility();
});

/**
 * Backend/dashboard-only data (DashboardLayout pages) — a lot of rows across a lot
 * of users, and none of it is needed to paint the public site. Fetched only after
 * the priority batch below settles, so it never competes with home/pricing/blog
 * for the first round of API requests.
 */
async function loadDashboardData() {
  // Anonymous visitors (the common case on Home/Pricing/Blog/Login/Register) can
  // never reach DashboardLayout, so there's nothing here for them to prefetch —
  // skip it entirely instead of paying for ~9 extra requests (including a
  // multi-hundred-KB node_item/connection dump) on every public page load.
  if (!authStore.isAuthenticated) return;

  try {
    await Promise.all([
      authStore.fetchUsers(),

      editorStore.fetchNodeCategories(),
      editorStore.fetchNodes(),
      editorStore.fetchWorkflows(),
      editorStore.fetchNodeItems(),
      editorStore.fetchConnections(),

      contentapiStore.fetchCollections(),
      contentapiStore.fetchDocuments(),
      contentapiStore.fetchImages(),
    ]);
  } catch (error) {
    // Background load — dashboard pages surface their own loading/error states
    // when the user actually navigates there, so this shouldn't interrupt
    // someone still reading the public site.
    console.error('[App] dashboard data load failed', error);
  }
}

// Ensure store initialization
async function initStore() {
  try {
    // MainLayout pages (Home, Pricing, Blog) — this is where visitors land first,
    // so their data is requested before anything DashboardLayout needs.
    // Only the homepage's own fetch should be able to trip the error toast below —
    // Pricing/Blog pages already render their own store `error` state inline, so a
    // hiccup there shouldn't read as "the whole app failed to load" on a homepage visit.
    await Promise.all([
      homepageStore.fetchHomePageData(),
      pricingStore.fetchPricing(),
      blogStore.fetchPosts().catch(() => {}),
      blogStore.fetchCategories().catch(() => {}),
      // The footer renders on every public page but has built-in fallback
      // content, so a failure here shouldn't reach the error toast.
      footerStore.fetchFooterData().catch(() => {}),
      authStore.initAuth(),
    ]);
  } catch (error) {
    const isNetwork = !error?.response || error?.message === 'Network Error';
    $q.notify({
      type: 'negative',
      message: isNetwork
        ? 'Could not connect to the server.'
        : 'Could not load all application data. Some features may be unavailable.',
      caption: error?.message || undefined,
      position: 'top',
      timeout: 8000,
    });
  } finally {
    isLoading.value = false;
  }

  void loadDashboardData();
}

onMounted(() => {
  // Chat widget is support/sales tooling, not part of the page itself — defer its
  // ~15-request cascade off the critical path so it never competes with the
  // priority data fetch or the initial render.
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(loadTawkTo, { timeout: 4000 });
  } else {
    setTimeout(loadTawkTo, 2000);
  }
  initStore();
});
</script>

<style></style>

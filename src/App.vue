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
import { useAuthStore } from './stores/auth-store';
import { useEditorStore } from './stores/editor-store';
import { useContentapiStore } from './stores/contentapi-store';

const $q = useQuasar();
const route = useRoute();
const authStore = useAuthStore();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();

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
  s1.setAttribute('crossorigin', '*');

  const s0 = document.getElementsByTagName('script')[0];
  (s0?.parentNode || document.head || document.body).insertBefore(s1, s0 || null);
}

watch(() => route.name, () => {
  syncTawkToVisibility();
});

// Every endpoint below requires a JWT, so loading them while signed out only
// produced a wall of 401s - and on the login page that is now the first thing
// a visitor sees. Fetch them once there is a token, and again when the user
// signs in, since the first pass happened before they had one.
function loadAuthenticatedData() {
  return Promise.all([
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
}

function notifyLoadFailure(error) {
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
}

watch(() => authStore.isAuthenticated, async (signedIn, wasSignedIn) => {
  if (!signedIn || wasSignedIn) return;
  try {
    await loadAuthenticatedData();
  } catch (error) {
    notifyLoadFailure(error);
  }
});

// Ensure store initialization
async function initStore() {
  try {
    await authStore.initAuth();

    if (authStore.isAuthenticated) {
      await loadAuthenticatedData();
    }
  } catch (error) {
    notifyLoadFailure(error);
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  loadTawkTo();
  initStore();
});
</script>

<style></style>

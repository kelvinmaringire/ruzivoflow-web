<template>
  <q-page class="flex flex-center">
    <img src="~assets/auth/wave.png" class="wave" alt="login-wave">
    <div class="column items-center q-gutter-md">
      <q-spinner color="primary" size="48px" />
      <div class="text-white text-subtitle1">Signing you in&hellip;</div>
    </div>
  </q-page>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import { useAuthStore } from '../../stores/auth-store';
import { useEditorStore } from '../../stores/editor-store';

defineOptions({
  name: 'SocialAuthCallback',
});

useMeta({ title: 'Signing in' });

const authStore = useAuthStore();
const editorStore = useEditorStore();
const router = useRouter();
const $q = useQuasar();

onMounted(async () => {
  // The backend hands tokens back in the URL fragment (never sent to any
  // server) rather than a query string - see accounts/views.py social_jwt_redirect.
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const access = params.get('access');
  const refresh = params.get('refresh');

  if (!access || !refresh) {
    $q.notify({
      type: 'negative',
      message: 'Google sign-in failed. Please try again.',
      position: 'top',
    });
    router.replace({ name: 'login' });
    return;
  }

  try {
    authStore.applyTokenPair({ access, refresh });

    $q.notify({
      type: 'positive',
      message: 'Authenticated',
      position: 'top',
    });

    await editorStore.fetchWorkflows();
    const hasWorkflows = (editorStore.workflows?.length || 0) > 0;
    router.replace({ name: hasWorkflows ? 'editor-home' : 'workflows' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: 'Google sign-in failed. Please try again.',
      position: 'top',
    });
    router.replace({ name: 'login' });
  }
});
</script>

<style scoped>
.wave {
  position: fixed;
  height: 100%;
  left: 0;
  bottom: 0;
  z-index: -1;
}
</style>

<template>
  <div class="mobile-block">
    <q-card class="mobile-block-card" flat bordered>
      <q-card-section>
        <div class="text-h6 text-weight-bold">{{ title }}</div>
        <div class="text-body2 text-grey-4 q-mt-xs">
          {{ message }}
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn
          v-if="isElectron"
          unelevated
          rounded
          color="primary"
          icon="crop_square"
          label="Maximize window"
          @click="maximizeWindow"
        />
        <q-btn
          unelevated
          rounded
          color="primary"
          icon="arrow_back"
          label="Back to editor"
          @click="router.push({ name: 'workflows' })"
        />
      </q-card-actions>
    </q-card>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { Platform } from 'quasar';

const router = useRouter();

// On the desktop app this gate only ever fires because the window was dragged
// narrower than Quasar's `md` breakpoint — "not available on mobile" reads as a
// missing feature there, which is what confused new users.
const isElectron = computed(() => Platform.is.electron);

const title = computed(() => (isElectron.value ? 'Window too narrow' : 'Desktop only'));

const message = computed(() => (isElectron.value
  ? 'The workflow node editor needs a wider window. Maximize Ruzivoflow, or drag the window wider, to carry on editing.'
  : 'The workflow node editor is not available on mobile yet.'));

function maximizeWindow() {
  window.ruzivoElectron?.maximizeWindow?.();
}
</script>

<style scoped>
.mobile-block {
  padding: 16px;
}

.mobile-block-card {
  max-width: 520px;
  margin: 0 auto;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}
</style>

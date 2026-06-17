<template>
  <div class="mobile-block">
    <q-card class="mobile-block-card" flat bordered>
      <q-card-section>
        <div class="text-h6 text-weight-bold">Desktop only</div>
        <div class="text-body2 text-grey-4 q-mt-xs">
          The workflow node editor is not available on mobile yet.
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn
          unelevated
          rounded
          color="primary"
          icon="arrow_back"
          label="Back to workflows"
          @click="router.push({ name: 'workflows' })"
        />
      </q-card-actions>
    </q-card>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';

const router = useRouter();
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

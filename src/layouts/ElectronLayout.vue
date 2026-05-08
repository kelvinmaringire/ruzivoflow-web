<template>
  <q-layout
    view="hhh Lpr fFf"
    :class="{ 'dashboard-bg electron-dashboard': isDashboardShell }"
  >
    <q-page-container :class="{ 'electron-page': isDashboardShell }">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

const isDashboardShell = computed(() => route.path.startsWith('/dashboard'));
</script>

<style scoped>
.electron-page {
  padding: 14px;
}

.dashboard-bg {
  background: radial-gradient(1200px 600px at 12% 0%, rgba(255, 152, 0, 0.1), transparent 55%),
    radial-gradient(900px 520px at 88% 18%, rgba(0, 188, 212, 0.1), transparent 60%),
    #0b0f17;
}
</style>

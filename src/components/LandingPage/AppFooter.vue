<template>
  <q-footer class="app-footer">
    <q-toolbar class="app-footer__toolbar">
      <div class="app-footer__inner">
        <div class="app-footer__left">
          &copy; {{ year }} {{ brand }}. All rights reserved.
        </div>
        <div class="app-footer__right">
          <slot name="right" />
        </div>
      </div>
    </q-toolbar>
  </q-footer>
</template>

<script setup>
const props = defineProps({
  brand: { type: String, default: 'Ruzivoflow' },
  year: { type: Number, default: () => new Date().getFullYear() },
});

const { brand, year } = props;
</script>

<style scoped>
.app-footer {
  background: #0b0f17;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.app-footer__toolbar {
  min-height: 44px;
  padding: 0 16px;
}

.app-footer__inner {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.app-footer__left {
  color: rgba(255, 255, 255, 0.72);
  font-size: 0.9rem;
  letter-spacing: 0.2px;
  white-space: nowrap;
}

.app-footer__right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.72);
}

@media (max-width: 600px) {
  .app-footer__inner {
    flex-direction: column;
    justify-content: center;
    padding: 10px 0;
  }

  .app-footer__left {
    white-space: normal;
    text-align: center;
  }
}
</style>

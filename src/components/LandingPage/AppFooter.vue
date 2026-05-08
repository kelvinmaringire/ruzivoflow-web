<template>
  <q-footer class="app-footer">
    <q-toolbar class="app-footer__toolbar">
      <div class="app-footer__inner">
        <div class="app-footer__left">
          &copy; {{ year }} {{ brand }}. All rights reserved.
        </div>
        <div class="app-footer__right">
          <router-link
            class="app-footer__link"
            :to="{ name: 'privacy-policy' }"
          >
            Privacy Policy
          </router-link>
          <span class="app-footer__sep" aria-hidden="true">·</span>
          <router-link
            class="app-footer__link"
            :to="{ name: 'terms-of-service' }"
          >
            Terms of Service
          </router-link>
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
  padding-top: 15px;
}

/* Extra inline-end padding so Tawk.to’s fixed bubble doesn’t cover footer links */
.app-footer__toolbar {
  min-height: 44px;
  padding-top: 0;
  padding-bottom: 0;
  padding-left: 16px;
  padding-right: calc(16px + 80px + env(safe-area-inset-right, 0px));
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
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  color: rgba(255, 255, 255, 0.72);
}

.app-footer__link {
  color: rgba(255, 255, 255, 0.78);
  text-decoration: none;
  font-size: 0.9rem;
  letter-spacing: 0.2px;
}

.app-footer__link:hover {
  color: #ff9800;
  text-decoration: underline;
}

.app-footer__sep {
  opacity: 0.45;
  user-select: none;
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

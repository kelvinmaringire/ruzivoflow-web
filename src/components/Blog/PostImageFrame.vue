<template>
  <div class="img-frame" :style="{ aspectRatio }">
    <template v-if="src">
      <img
        :src="src"
        alt=""
        aria-hidden="true"
        class="img-frame__backdrop"
        loading="lazy"
        decoding="async"
      />
      <img
        :src="src"
        :alt="alt"
        class="img-frame__fg"
        :loading="loading"
        decoding="async"
      />
    </template>
    <div v-else class="img-frame__fallback">
      <q-icon name="article" :size="fallbackIconSize" color="grey-6" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  src: {
    type: String,
    default: '',
  },
  alt: {
    type: String,
    default: '',
  },
  aspectRatio: {
    type: String,
    default: '16/10',
  },
  loading: {
    type: String,
    default: 'lazy',
  },
  fallbackIconSize: {
    type: String,
    default: '36px',
  },
});
</script>

<style scoped>
/*
 * The foreground image is always shown uncropped via object-fit: contain.
 * The blurred backdrop copy fills any leftover space so posts with different
 * aspect ratios still produce a uniform, intentional-looking frame instead of
 * plain letterbox bars.
 */
.img-frame {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
}

.img-frame__backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(30px) saturate(1.15) brightness(0.55);
  transform: scale(1.2);
}

.img-frame__fg {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  vertical-align: top;
}

.img-frame__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

@media (prefers-reduced-motion: no-preference) {
  .img-frame__backdrop {
    transition: filter 200ms ease;
  }
}
</style>

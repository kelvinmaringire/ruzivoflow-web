<template>
  <span
    class="chart-swatch"
    :class="{ 'chart-swatch--gradient': !!gradient }"
    :style="swatchStyle"
    :aria-hidden="true"
  >
    <span
      v-for="(bar, i) in bars"
      :key="i"
      class="chart-swatch__bar"
      :style="{ background: bar, height: BAR_HEIGHTS[i] }"
    />
  </span>
</template>

<script setup>
import { computed } from 'vue';

/**
 * The colour preview shown at the right of a chart theme / colour scale
 * option. Two shapes, one box:
 *  - `gradient`: a colour scale, painted left-to-right like its colour bar.
 *  - `swatch`:   a theme, drawn as a mini bar chart on the theme's own plot
 *                background so the pairing of background and series colours
 *                is visible at a glance — that pairing is the whole point of
 *                choosing a theme.
 */
const props = defineProps({
  /** CSS gradient string for a colour scale. */
  gradient: { type: String, default: '' },
  /** `{ background, border, bars }` for a theme (see chartSwatches.js). */
  swatch: { type: Object, default: null },
});

// Staggered so three bars read as a chart rather than a striped block.
const BAR_HEIGHTS = ['46%', '78%', '60%'];

const bars = computed(() => (props.gradient ? [] : props.swatch?.bars ?? []));

const swatchStyle = computed(() => {
  if (props.gradient) {
    return { background: props.gradient, borderColor: 'rgba(255,255,255,0.28)' };
  }
  if (!props.swatch) return { background: 'transparent', borderColor: 'transparent' };
  return {
    background: props.swatch.background,
    borderColor: props.swatch.border,
  };
});
</script>

<style scoped>
.chart-swatch {
  display: inline-flex;
  align-items: flex-end;
  justify-content: center;
  gap: 2px;
  width: 44px;
  height: 20px;
  padding: 0 3px 3px;
  border: 1px solid transparent;
  border-radius: 4px;
  /* The dropdown menu sits on a dark surface and several themes are white,
     so the box needs its own edge to stay a distinct shape. */
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35);
  flex: 0 0 auto;
  overflow: hidden;
}

.chart-swatch--gradient {
  padding: 0;
}

.chart-swatch__bar {
  flex: 1 1 0;
  min-width: 0;
  border-radius: 1px 1px 0 0;
}
</style>

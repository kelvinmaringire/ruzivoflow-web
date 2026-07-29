<template>
  <q-select
    :model-value="modelValue"
    :options="CHART_THEME_OPTIONS"
    label="Chart theme"
    emit-value
    map-options
    dense
    filled
    dark
    hide-bottom-space
    :hint="hint"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #prepend>
      <q-icon name="palette" />
    </template>
    <template #option="scope">
      <q-item v-bind="scope.itemProps">
        <q-item-section>
          <q-item-label class="chart-theme-select__label">{{ scope.opt.label }}</q-item-label>
        </q-item-section>
        <q-item-section side>
          <ChartSwatch :swatch="themeSwatch(scope.opt.value)" />
        </q-item-section>
      </q-item>
    </template>
    <template #append>
      <ChartSwatch :swatch="themeSwatch(modelValue)" />
    </template>
  </q-select>
</template>

<script setup>
/**
 * "Chart theme" dropdown, shared by every visualization node panel.
 *
 * Wraps q-select only to add the colour preview: each option shows the
 * theme's real plot background and series colours as a mini bar chart on the
 * far right, and the selected one repeats inside the closed field. A name
 * plus a sentence of prose ("gray R-style theme") does not tell a
 * non-technical user what they are about to get; the swatch does, without
 * them having to apply each theme in turn to find out.
 */
import { CHART_THEME_OPTIONS } from './chartThemes';
import { themeSwatch } from './chartSwatches';
import ChartSwatch from './ChartSwatch.vue';

defineProps({
  modelValue: { type: String, default: '' },
  hint: { type: String, default: '' },
});

defineEmits(['update:modelValue']);
</script>

<style scoped>
/* Theme labels carry a parenthetical description, so let them wrap rather
   than truncate — the swatch keeps its own column either way. */
.chart-theme-select__label {
  white-space: normal;
}
</style>

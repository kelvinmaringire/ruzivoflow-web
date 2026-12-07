<template>
  <q-select
    :model-value="modelValue"
    :options="COLORSCALE_OPTIONS"
    label="Color scale"
    emit-value
    map-options
    dense
    filled
    dark
    hide-bottom-space
    :clearable="clearable"
    :hint="hint"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #prepend>
      <q-icon name="invert_colors" />
    </template>
    <template #option="scope">
      <q-item v-bind="scope.itemProps">
        <q-item-section>
          <q-item-label>{{ scope.opt.label }}</q-item-label>
        </q-item-section>
        <q-item-section side>
          <ChartSwatch :gradient="colorscaleGradient(scope.opt.value) || ''" />
        </q-item-section>
      </q-item>
    </template>
    <template v-if="colorscaleGradient(modelValue)" #append>
      <ChartSwatch :gradient="colorscaleGradient(modelValue) || ''" />
    </template>
  </q-select>
</template>

<script setup>
/**
 * "Color scale" dropdown, shared by Heatmap and Treemap.
 *
 * Each option paints its actual gradient on the far right, left-to-right in
 * the same direction as the chart's colour bar. "Hot", "Cividis" and
 * "Portland" are Plotly's internal names and mean nothing to someone who
 * hasn't used them — the gradient is the only part of this list a
 * non-technical user can actually read.
 *
 * `#append` is conditional because Treemap allows an empty selection
 * (colour scale optional): with no value there is nothing to preview, and an
 * empty box next to the clear button would just look broken.
 */
import { COLORSCALE_OPTIONS } from './heatmapChartConfig';
import { colorscaleGradient } from './chartSwatches';
import ChartSwatch from './ChartSwatch.vue';

defineProps({
  modelValue: { type: String, default: '' },
  hint: { type: String, default: '' },
  clearable: { type: Boolean, default: false },
});

defineEmits(['update:modelValue']);
</script>

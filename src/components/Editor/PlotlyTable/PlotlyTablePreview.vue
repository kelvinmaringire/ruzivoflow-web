<template>
  <section
    v-if="hasTablePreview"
    class="plotly-table-preview"
  >
    <div class="plotly-table-preview__heading row items-center no-wrap q-mb-xs">
      <q-icon
        name="table_chart"
        size="sm"
        class="q-mr-xs"
      />
      <span class="text-subtitle2 text-weight-medium">{{ title }}</span>
      <q-chip
        v-if="previewRowLabel"
        dense
        outline
        color="primary"
        class="q-ml-sm"
      >
        {{ previewRowLabel }}
      </q-chip>
      <q-space />
      <slot name="heading-actions" />
      <q-btn-toggle
        v-if="showRowToggle"
        :model-value="previewMaxRows"
        dense
        unelevated
        toggle-color="primary"
        :options="previewRowOptions"
        class="plotly-table-preview__toggle"
        :disable="loading || toggleDisabled"
        @update:model-value="$emit('update:previewMaxRows', $event)"
      />
    </div>
    <div
      v-if="hasPlotlyTable"
      ref="plotHostRef"
      class="plotly-table-plot-host"
      :class="{ 'plotly-table-plot-host--loading': loading }"
    />
    <div
      v-else-if="legacyHtmlTable"
      class="table-container"
    >
      <div v-html="legacyHtmlTable" />
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import DOMPurify from 'dompurify';
import {
  PREVIEW_ROW_OPTIONS,
  extractPlotlyTableFigure,
  previewRowLabelFromResponse,
} from './plotlyTable';
import { usePlotlyTable } from './usePlotlyTable';

const props = defineProps({
  responseData: {
    type: Object,
    default: null,
  },
  title: {
    type: String,
    default: 'Data preview',
  },
  loading: {
    type: Boolean,
    default: false,
  },
  showRowToggle: {
    type: Boolean,
    default: false,
  },
  previewMaxRows: {
    type: Number,
    default: 5,
  },
  previewRowOptions: {
    type: Array,
    default: () => PREVIEW_ROW_OPTIONS,
  },
  toggleDisabled: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['update:previewMaxRows']);

const plotlyFigure = computed(() => extractPlotlyTableFigure(props.responseData));

const {
  plotHostRef,
  hasPlotlyTable,
  renderPlot,
  setupResizeObserver,
} = usePlotlyTable(plotlyFigure, {
  renderKeyExtra: () => ({ preview: props.previewMaxRows }),
  onRenderError: (err) => {
    console.error('[PlotlyTablePreview] render failed', err);
  },
});

const legacyHtmlTable = computed(() => {
  const html = props.responseData?.html_table;
  if (!html || hasPlotlyTable.value) return '';
  return DOMPurify.sanitize(html);
});

const hasTablePreview = computed(
  () => hasPlotlyTable.value || Boolean(legacyHtmlTable.value),
);

const previewRowLabel = computed(() => {
  if (!hasTablePreview.value) return '';
  return previewRowLabelFromResponse(props.responseData, props.previewMaxRows);
});

onMounted(() => {
  if (hasPlotlyTable.value) {
    renderPlot();
  }
  setupResizeObserver();
});

defineExpose({
  hasPlotlyTable,
  hasTablePreview,
  renderPlot,
});
</script>

<style scoped lang="scss">
.plotly-table-preview__heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.plotly-table-preview__toggle {
  flex-shrink: 0;
}

.plotly-table-plot-host {
  width: 100%;
  min-height: min(160px, 24vh);
  max-height: min(720px, 70vh);
  overflow: auto;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);

  :deep(.js-plotly-plot),
  :deep(.plot-container),
  :deep(.svg-container) {
    max-width: none;
  }
}

.plotly-table-plot-host--loading {
  opacity: 0.65;
}
</style>

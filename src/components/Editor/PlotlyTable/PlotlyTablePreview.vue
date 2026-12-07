<template>
  <q-expansion-item
    v-if="hasTablePreview"
    v-model="expanded"
    dense
    expand-icon-toggle
    icon="table_chart"
    class="plotly-table-preview"
    header-class="plotly-table-preview__header"
  >
    <template #header>
      <q-item-section avatar>
        <q-icon name="table_chart" size="sm" />
      </q-item-section>
      <q-item-section>
        <q-item-label class="text-subtitle2 text-weight-medium">
          {{ title }}
        </q-item-label>
        <q-item-label v-if="previewRowLabel" caption>
          {{ previewRowLabel }}
        </q-item-label>
      </q-item-section>
      <q-item-section side>
        <div
          class="plotly-table-preview__header-actions row items-center no-wrap q-gutter-xs"
          @click.stop
        >
          <slot name="heading-actions" />
          <q-btn-toggle
            v-if="showRowToggle"
            v-model="previewMaxRows"
            dense
            unelevated
            toggle-color="primary"
            :options="previewRowOptions"
            class="plotly-table-preview__toggle"
            :disable="loading || toggleDisabled || isRendering"
          />
        </div>
      </q-item-section>
    </template>

    <div class="plotly-table-preview__body q-pa-sm">
      <div
        v-if="hasPlotlyTable"
        class="plotly-table-plot-host-wrap relative-position"
      >
        <div
          ref="plotHostRef"
          class="plotly-table-plot-host"
          :class="{ 'plotly-table-plot-host--busy': showLoadingOverlay }"
        />
        <q-inner-loading
          :showing="showLoadingOverlay"
          color="primary"
          class="plotly-table-plot-host__loading"
        >
          <q-spinner-dots size="36px" color="primary" />
          <div class="plotly-table-plot-host__loading-label q-mt-sm">
            {{ loadingLabel }}
          </div>
        </q-inner-loading>
      </div>
      <div
        v-else-if="legacyHtmlTable"
        class="table-container relative-position"
        :class="{ 'table-container--busy': showLoadingOverlay }"
      >
        <q-inner-loading
          :showing="showLoadingOverlay"
          color="primary"
        >
          <q-spinner-dots size="36px" color="primary" />
          <div class="plotly-table-plot-host__loading-label q-mt-sm">
            {{ loadingLabel }}
          </div>
        </q-inner-loading>
        <div v-html="legacyHtmlTable" />
      </div>
    </div>
  </q-expansion-item>
</template>

<script setup>
import {
  computed, onMounted, ref, watch, nextTick,
} from 'vue';
import DOMPurify from 'dompurify';
import {
  PREVIEW_ROW_OPTIONS,
  extractPlotlyTableFigure,
  previewRowLabelFromResponse,
  buildTablePreviewSignature,
  isTablePreviewCollapsedByDefault,
  resolveTablePreviewResponse,
  hasTablePreviewData,
} from './plotlyTable';
import { usePlotlyTable } from './usePlotlyTable';

const previewMaxRows = defineModel('previewMaxRows', {
  type: Number,
  default: 5,
});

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
  loadingLabel: {
    type: String,
    default: 'Rendering preview…',
  },
  showRowToggle: {
    type: Boolean,
    default: true,
  },
  previewRowOptions: {
    type: Array,
    default: () => PREVIEW_ROW_OPTIONS,
  },
  toggleDisabled: {
    type: Boolean,
    default: false,
  },
  /** When set, checked against TABLE_PREVIEW_COLLAPSED_PANEL_KEYS for initial open state. */
  panelKey: {
    type: String,
    default: '',
  },
  defaultExpanded: {
    type: Boolean,
    default: true,
  },
});

function resolveInitialExpanded() {
  if (props.panelKey) {
    return !isTablePreviewCollapsedByDefault(props.panelKey);
  }
  return props.defaultExpanded;
}

const expanded = ref(resolveInitialExpanded());

const previewState = computed(() => {
  const signature = buildTablePreviewSignature(props.responseData, {
    preview: previewMaxRows.value,
  });
  const normalized = resolveTablePreviewResponse(props.responseData) ?? props.responseData;
  return { signature, normalized };
});

const tablePreviewSignature = computed(() => previewState.value.signature);

const normalizedResponseData = computed(() => previewState.value.normalized);

const plotlyFigure = computed(
  () => extractPlotlyTableFigure(normalizedResponseData.value),
);

const {
  plotHostRef,
  hasPlotlyTable,
  isRendering,
  renderPlot,
  setupResizeObserver,
} = usePlotlyTable(plotlyFigure, {
  renderKeyExtra: () => ({ preview: previewMaxRows.value }),
  onRenderError: (err) => {
    console.error('[PlotlyTablePreview] render failed', err);
  },
});

const legacyHtmlTable = computed(() => {
  const html = normalizedResponseData.value?.html_table;
  if (!html || hasPlotlyTable.value) return '';
  const trimmed = String(html).trim();
  if (!trimmed) return '';
  return DOMPurify.sanitize(html);
});

const hasTablePreview = computed(
  () => hasTablePreviewData(normalizedResponseData.value),
);

const previewRowLabel = computed(() => {
  if (!hasTablePreview.value) return '';
  return previewRowLabelFromResponse(normalizedResponseData.value, previewMaxRows.value);
});

const showLoadingOverlay = computed(
  () => props.loading || isRendering.value,
);

async function refreshPlotLayout() {
  if (!expanded.value || !hasPlotlyTable.value) return;
  await nextTick();
  await renderPlot();
  setupResizeObserver();
}

watch(expanded, (open) => {
  if (open) refreshPlotLayout();
});

watch(tablePreviewSignature, () => {
  refreshPlotLayout();
});

onMounted(() => {
  if (expanded.value && hasPlotlyTable.value) {
    refreshPlotLayout();
  } else {
    setupResizeObserver();
  }
});

defineExpose({
  hasPlotlyTable,
  hasTablePreview,
  isRendering,
  expanded,
  renderPlot,
});
</script>

<style scoped lang="scss">
.plotly-table-preview {
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.plotly-table-preview :deep(.plotly-table-preview__header) {
  color: var(--enp-text, #e2e8f0);
  min-height: 40px;
  padding-top: 2px;
  padding-bottom: 2px;
}

.plotly-table-preview :deep(.q-item__label--caption) {
  color: rgba(226, 232, 240, 0.65);
  font-size: 10px;
}

.plotly-table-preview__header-actions {
  flex-shrink: 0;
}

.plotly-table-preview__toggle {
  flex-shrink: 0;
}

.plotly-table-preview__body {
  border-top: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.12));
  // Wide tables scroll inside their own box; never widen the host panel.
  min-width: 0;
}

.plotly-table-plot-host-wrap {
  width: 100%;
  min-width: 0;
  max-width: 100%;
}

.plotly-table-plot-host {
  width: 100%;
  max-width: 100%;
  min-height: min(160px, 24vh);
  max-height: min(720px, 70vh);
  overflow-x: auto;
  overflow-y: auto;
  // Keep the editor canvas still once the table hits its left/right end.
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);

  :deep(.js-plotly-plot),
  :deep(.plot-container),
  :deep(.svg-container) {
    max-width: none;
  }
}

.plotly-table-plot-host--busy,
.table-container--busy {
  opacity: 0.55;
  pointer-events: none;
}

.plotly-table-plot-host__loading {
  border-radius: var(--enp-radius-sm, 10px);
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(4px);
}

.plotly-table-plot-host__loading-label {
  font-size: 11px;
  letter-spacing: 0.02em;
  color: rgba(226, 232, 240, 0.88);
  text-align: center;
}

// `node-panel-shared.scss` styles `.table-container`, but that sheet is imported
// into each *node panel's* scoped block, so its selectors carry the panel's
// data-v attribute and never reach this element — the legacy HTML table has to
// bring its own horizontal scroll or it is clipped by the panel's overflow-x.
.table-container {
  min-height: min(120px, 18vh);
  max-width: 100%;
  overflow-x: auto;
  overflow-y: auto;
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
}
</style>

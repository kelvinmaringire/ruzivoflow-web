<template>
  <div class="editor-node-panel threshold-tuner-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to preprocessed holdout data and ensure a trained
        binary classification model exists upstream.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Holdout dataset"
          :response-data="sourceNodeItem?.response_data"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="hourglass_empty"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the upstream node to show holdout preview.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <q-banner
        dense
        rounded
        class="threshold-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="tune"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Tune the binary classification cutoff on holdout data. The selected
          threshold can be used in downstream Predict / Save Model nodes.
        </div>
      </q-banner>

      <div class="column q-gutter-md q-mb-md">
        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="objective"
              :options="objectiveOptions"
              label="Objective"
              emit-value
              map-options
              dense
              filled
              dark
              hint="Optimization target for threshold search."
            >
              <template #prepend>
                <q-icon name="emoji_events" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="defaultThreshold"
              type="number"
              label="default_threshold"
              dense
              filled
              dark
              :min="0"
              :max="1"
              step="0.01"
              hint="Baseline threshold for comparison."
            >
              <template #prepend>
                <q-icon name="adjust" />
              </template>
            </q-input>
          </div>
        </div>

        <q-input
          v-if="objective === 'min_precision'"
          v-model.number="minPrecision"
          type="number"
          label="min_precision"
          dense
          filled
          dark
          :min="0"
          :max="1"
          step="0.01"
          hint="Find threshold with highest recall while meeting this precision."
        >
          <template #prepend>
            <q-icon name="verified" />
          </template>
        </q-input>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="targetColumn"
              :options="columnOptions"
              label="Target column (y)"
              emit-value
              map-options
              dense
              filled
              dark
              :hint="targetHint"
            >
              <template #prepend>
                <q-icon name="flag" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="featureColumns"
              :options="featureColumnOptions"
              label="Feature columns (optional)"
              multiple
              use-chips
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Leave empty to use train-config feature names."
            >
              <template #prepend>
                <q-icon name="view_column" />
              </template>
            </q-select>
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="modelNodeItemId"
              type="number"
              label="model_node_item_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Prefer this when selecting from a specific model node."
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="modelFileId"
              type="number"
              label="model_file_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Optional direct model override."
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="testParquetFileId"
              type="number"
              label="test_parquet_file_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Optional holdout parquet override."
            />
          </div>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Tune threshold"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <q-list
        v-if="thresholdConfig"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Threshold tuning summary
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="statusColor">
              {{ thresholdConfig.status ?? 'unknown' }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Objective</q-item-label>
            <q-item-label>{{ thresholdConfig.objective ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Optimal threshold</q-item-label>
            <q-item-label>{{ formatNumber(optimalThreshold) }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Positive class</q-item-label>
            <q-item-label>{{ thresholdConfig.positive_class ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-table
        v-if="metricsRows.length"
        title="Threshold metrics"
        :rows="metricsRows"
        :columns="metricsColumns"
        row-key="metric"
        dense
        flat
        bordered
        dark
        class="threshold-metrics-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      />

      <div
        v-if="figureOptions.length"
        class="q-mb-sm"
      >
        <q-select
          v-model="selectedFigureKey"
          :options="figureOptions"
          label="Chart"
          emit-value
          map-options
          dense
          filled
          dark
        >
          <template #prepend>
            <q-icon name="query_stats" />
          </template>
        </q-select>
      </div>

      <section
        v-show="activeFigure || running"
        class="threshold-plot-section q-mb-md"
      >
        <div class="threshold-plot-heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Threshold chart</span>
        </div>
        <div
          ref="plotHostRef"
          class="threshold-plot-host"
          :class="{ 'threshold-plot-host--loading': running }"
        />
      </section>

      <div
        v-if="responseMessage && !hasRunResult && !running"
        class="editor-node-placeholder q-mb-md"
      >
        <q-icon
          name="info"
          size="2em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          {{ responseMessage }}
        </div>
      </div>

      <div
        v-if="!hasRunResult && !running && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="tune"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure tuning options and click <strong>Tune threshold</strong>.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, onBeforeUnmount, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';

defineOptions({ name: 'ThresholdTunerNodePanel' });

const OBJECTIVE_OPTIONS = [
  { label: 'F1', value: 'f1' },
  { label: 'Precision', value: 'precision' },
  { label: 'Recall', value: 'recall' },
  { label: 'Youden (TPR - FPR)', value: 'youden' },
  { label: 'Min precision', value: 'min_precision' },
];

const METRICS_COLUMNS = [
  {
    name: 'metric', label: 'Metric', field: 'metric', align: 'left', sortable: true,
  },
  {
    name: 'optimal', label: 'Optimal', field: 'optimal', align: 'right', sortable: false,
  },
  {
    name: 'default', label: 'Default', field: 'default', align: 'right', sortable: false,
  },
];

const PLOTLY_CONFIG = {
  responsive: true,
  displayModeBar: true,
  displaylogo: false,
};

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const objective = ref('f1');
const minPrecision = ref(0.8);
const defaultThreshold = ref(0.5);
const targetColumn = ref(null);
const featureColumns = ref([]);
const modelNodeItemId = ref(null);
const modelFileId = ref(null);
const testParquetFileId = ref(null);
const selectedFigureKey = ref(null);
const running = ref(false);
const plotHostRef = ref(null);

let resizeObserver = null;
let resizeRafId = null;
let lastObservedSize = { w: 0, h: 0 };
let renderInProgress = false;
let plotlyModule = null;

function extractErrorMessage(err) {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (Array.isArray(data)) return data.join(' ');
  return data?.error
    ?? data?.detail
    ?? data?.message
    ?? err?.message
    ?? null;
}

function normalizeNumber(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

function normalizeStringList(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.map((v) => String(v)).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(/[,;]/).map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

function normalizeObjective(raw) {
  const value = String(raw || '').trim().toLowerCase();
  return OBJECTIVE_OPTIONS.some((o) => o.value === value) ? value : 'f1';
}

function formatNumber(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function prettifyKey(key) {
  const raw = String(key || '').replace(/_/g, ' ');
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

async function getPlotly() {
  if (!plotlyModule) {
    plotlyModule = (await import('plotly.js-dist-min')).default;
  }
  return plotlyModule;
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const thresholdConfig = computed(
  () => outputResponseData.value?.threshold_config
    ?? outputResponseData.value?.thresholdConfig
    ?? null,
);

const thresholdResult = computed(
  () => outputResponseData.value?.threshold_result
    ?? outputResponseData.value?.thresholdResult
    ?? null,
);

const optimalThreshold = computed(
  () => outputResponseData.value?.optimal_threshold
    ?? thresholdResult.value?.optimal_threshold
    ?? null,
);

const plotlyFigures = computed(
  () => outputResponseData.value?.plotly_figures ?? {},
);

const primaryFigure = computed(
  () => outputResponseData.value?.plotly_figure
    ?? outputResponseData.value?.figure
    ?? null,
);

const activeFigure = computed(() => {
  if (selectedFigureKey.value && plotlyFigures.value[selectedFigureKey.value]) {
    return plotlyFigures.value[selectedFigureKey.value];
  }
  return primaryFigure.value;
});

const hasRunResult = computed(
  () => thresholdConfig.value?.status === 'complete'
    || thresholdResult.value?.status === 'complete',
);

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const statusColor = computed(() => {
  const status = thresholdConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const objectiveOptions = OBJECTIVE_OPTIONS;
const metricsColumns = METRICS_COLUMNS;

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const featureColumnOptions = computed(() => availableColumns.value
  .filter((col) => col !== targetColumn.value)
  .map((col) => ({ label: col, value: col })));

const figureOptions = computed(() => Object.keys(plotlyFigures.value).map((key) => ({
  label: prettifyKey(key),
  value: key,
})));

const targetHint = computed(() => {
  const fromCfg = thresholdConfig.value?.target_column;
  if (fromCfg) return `Leave empty to inherit "${fromCfg}" from train config.`;
  return 'Required unless inferred from upstream train config.';
});

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const canRun = computed(() => Boolean(
  hasUpstreamData.value
  && (targetColumn.value || thresholdConfig.value?.target_column),
));

const metricsRows = computed(() => {
  const tuned = thresholdResult.value?.threshold_metrics || {};
  const baseline = thresholdResult.value?.default_metrics || {};
  const keys = ['precision', 'recall', 'f1', 'accuracy'];
  return keys.map((metric) => ({
    metric,
    optimal: formatNumber(tuned[metric]),
    default: formatNumber(baseline[metric]),
  }));
});

const renderKey = computed(() => {
  const fig = activeFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      selected: selectedFigureKey.value,
      traces: fig.data?.length ?? 0,
    });
  } catch {
    return 'plot';
  }
});

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  objective.value = normalizeObjective(
    fd.objective ?? fd.tuning_objective ?? fd.tuningObjective,
  );
  minPrecision.value = normalizeNumber(fd.min_precision ?? fd.minPrecision) ?? 0.8;
  defaultThreshold.value = normalizeNumber(fd.default_threshold ?? fd.defaultThreshold) ?? 0.5;
  targetColumn.value = (fd.target_column ?? fd.targetColumn ?? null);
  featureColumns.value = normalizeStringList(
    fd.feature_columns ?? fd.featureColumns,
  ).filter((c) => availableColumns.value.includes(c));
  modelNodeItemId.value = normalizeNumber(
    fd.model_node_item_id ?? fd.modelNodeItemId ?? fd.train_node_item_id ?? fd.trainNodeItemId,
  );
  modelFileId.value = normalizeNumber(fd.model_file_id ?? fd.modelFileId);
  testParquetFileId.value = normalizeNumber(
    fd.test_parquet_file_id ?? fd.testParquetFileId,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    objective: objective.value,
    min_precision: minPrecision.value,
    default_threshold: defaultThreshold.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  const resolvedTarget = targetColumn.value || thresholdConfig.value?.target_column;
  if (resolvedTarget) payload.target_column = resolvedTarget;
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];
  if (modelNodeItemId.value != null) payload.model_node_item_id = modelNodeItemId.value;
  if (modelFileId.value != null) payload.model_file_id = modelFileId.value;
  if (testParquetFileId.value != null) payload.test_parquet_file_id = testParquetFileId.value;
  return payload;
}

watch(
  () => ({ fd: nodeItem.value?.formData, cols: availableColumns.value }),
  ({ fd }) => {
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(availableColumns, (cols) => {
  if (targetColumn.value && !cols.includes(targetColumn.value)) targetColumn.value = null;
  featureColumns.value = featureColumns.value.filter((c) => cols.includes(c));
});

watch(figureOptions, (options) => {
  if (!options.length) {
    selectedFigureKey.value = null;
    return;
  }
  const hasCurrent = options.some((o) => o.value === selectedFigureKey.value);
  if (!hasCurrent) selectedFigureKey.value = options[0].value;
}, { immediate: true });

function schedulePlotResize(el) {
  if (!el || resizeRafId != null) return;
  resizeRafId = requestAnimationFrame(async () => {
    resizeRafId = null;
    if (!plotHostRef.value || !activeFigure.value) return;
    const { width, height } = el.getBoundingClientRect();
    const w = Math.round(width);
    const h = Math.round(height);
    if (w < 2 || h < 2) return;
    if (w === lastObservedSize.w && h === lastObservedSize.h) return;
    lastObservedSize = { w, h };
    try {
      const Plotly = await getPlotly();
      Plotly.Plots.resize(el);
    } catch (err) {
      console.warn('[ThresholdTuner] resize skipped', err);
    }
  });
}

function setupResizeObserver() {
  if (typeof ResizeObserver === 'undefined' || !plotHostRef.value) return;
  resizeObserver?.disconnect();
  lastObservedSize = { w: 0, h: 0 };
  resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry?.target || renderInProgress) return;
    schedulePlotResize(entry.target);
  });
  resizeObserver.observe(plotHostRef.value);
}

async function renderPlot() {
  const fig = activeFigure.value;
  const el = plotHostRef.value;
  if (!fig || !el || renderInProgress) return;

  renderInProgress = true;
  await nextTick();
  const layout = {
    ...(fig.layout || {}),
    autosize: true,
    paper_bgcolor: fig.layout?.paper_bgcolor ?? 'rgba(0,0,0,0)',
    plot_bgcolor: fig.layout?.plot_bgcolor ?? 'rgba(0,0,0,0)',
  };

  try {
    const Plotly = await getPlotly();
    await Plotly.react(el, fig.data || [], layout, PLOTLY_CONFIG);
    lastObservedSize = { w: 0, h: 0 };
    schedulePlotResize(el);
  } catch (err) {
    console.error('[ThresholdTuner] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render threshold chart' });
  } finally {
    renderInProgress = false;
  }
}

async function purgePlot() {
  if (!plotHostRef.value) return;
  try {
    const Plotly = await getPlotly();
    Plotly.purge(plotHostRef.value);
  } catch {
    // host may be detached
  }
}

watch(renderKey, (key) => {
  if (key) renderPlot();
  else purgePlot();
});

watch(plotHostRef, (el) => {
  if (el && activeFigure.value) setupResizeObserver();
});

onMounted(() => {
  if (activeFigure.value) renderPlot();
  setupResizeObserver();
});

onBeforeUnmount(() => {
  if (resizeRafId != null) {
    cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  purgePlot();
});

async function handleRun() {
  if (!canRun.value) {
    $q.notify({ type: 'warning', message: 'Select holdout columns and model context first' });
    return;
  }
  if (defaultThreshold.value < 0 || defaultThreshold.value > 1) {
    $q.notify({ type: 'warning', message: 'default_threshold must be between 0 and 1' });
    return;
  }
  if (objective.value === 'min_precision' && (minPrecision.value < 0 || minPrecision.value > 1)) {
    $q.notify({ type: 'warning', message: 'min_precision must be between 0 and 1' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    await renderPlot();
    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Threshold tuning completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No threshold tuning results returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Threshold tuning failed',
    });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.threshold-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.threshold-plot-heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.threshold-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.threshold-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.threshold-plot-host--loading {
  opacity: 0.65;
}

.threshold-metrics-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

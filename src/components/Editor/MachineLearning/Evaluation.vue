<template>
  <div class="editor-node-panel evaluation-node-container">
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
        Connect this node to preprocessed holdout data (usually Split Data test parquet)
        and ensure a trained model exists upstream.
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
        class="evaluation-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="analytics"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Evaluate a saved LightGBM model on holdout data. This node computes sklearn
          metrics and charts only — no retraining.
        </div>
      </q-banner>

      <div class="column q-gutter-md q-mb-md">
        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="taskType"
              :options="taskTypeOptions"
              label="Task type"
              emit-value
              map-options
              dense
              filled
              dark
              hint="Required — classification or regression."
            >
              <template #prepend>
                <q-icon name="psychology" />
              </template>
            </q-select>
          </div>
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
              :hint="targetColumnHint"
            >
              <template #prepend>
                <q-icon name="flag" />
              </template>
            </q-select>
          </div>
        </div>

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
          hint="Leave empty to use train-config features or numeric columns."
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
        </q-select>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-select
              v-model="average"
              :options="averageOptions"
              label="Average (classification)"
              emit-value
              map-options
              dense
              filled
              dark
              :disable="taskType !== 'classification'"
              hint="Used for multiclass precision/recall/F1."
            >
              <template #prepend>
                <q-icon name="tune" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="modelFileIdOverride"
              type="number"
              label="model_file_id (optional override)"
              dense
              filled
              dark
              clearable
              hint="Leave empty to discover upstream trained model."
            >
              <template #prepend>
                <q-icon name="description" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="testParquetIdOverride"
              type="number"
              label="test_parquet_file_id (optional override)"
              dense
              filled
              dark
              clearable
              hint="Leave empty to use connected/ancestor holdout parquet."
            >
              <template #prepend>
                <q-icon name="table_view" />
              </template>
            </q-input>
          </div>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run evaluation"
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
        v-if="evalConfig"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Evaluation summary
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="evalStatusColor">
              {{ evalConfig.status ?? 'unknown' }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Task</q-item-label>
            <q-item-label>{{ evalConfig.task_type ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Target</q-item-label>
            <q-item-label>{{ evalConfig.target_column ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Samples</q-item-label>
            <q-item-label>{{ evalConfig.n_samples ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Model file id</q-item-label>
            <q-item-label>{{ evalConfig.model_file_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Feature count</q-item-label>
            <q-item-label>{{ evalConfig.feature_names?.length ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-table
        v-if="metricRows.length"
        title="Metrics"
        :rows="metricRows"
        :columns="metricColumns"
        row-key="metric"
        dense
        flat
        bordered
        dark
        class="evaluation-metrics-table q-mb-md"
        :pagination="{ rowsPerPage: 12 }"
      >
        <template #body-cell-value="props">
          <q-td :props="props">
            {{ props.row.formattedValue }}
          </q-td>
        </template>
      </q-table>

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
        class="evaluation-plot-section q-mb-md"
      >
        <div class="evaluation-plot-heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Evaluation chart</span>
        </div>
        <div
          ref="plotHostRef"
          class="evaluation-plot-host"
          :class="{ 'evaluation-plot-host--loading': running }"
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
          name="analytics"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure options and click <strong>Run evaluation</strong> to score the holdout set.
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

defineOptions({ name: 'EvaluationNodePanel' });

const TASK_TYPE_OPTIONS = [
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const AVERAGE_OPTIONS = [
  { label: 'Weighted', value: 'weighted' },
  { label: 'Macro', value: 'macro' },
  { label: 'Micro', value: 'micro' },
];

const METRIC_COLUMNS = [
  {
    name: 'metric', label: 'Metric', field: 'metric', align: 'left', sortable: true,
  },
  {
    name: 'value', label: 'Value', field: 'value', align: 'right', sortable: false,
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

const targetColumn = ref(null);
const taskType = ref(null);
const featureColumns = ref([]);
const average = ref('weighted');
const modelFileIdOverride = ref(null);
const testParquetIdOverride = ref(null);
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

async function getPlotly() {
  if (!plotlyModule) {
    plotlyModule = (await import('plotly.js-dist-min')).default;
  }
  return plotlyModule;
}

function normalizeTaskType(raw) {
  const value = String(raw || '').trim().toLowerCase();
  return TASK_TYPE_OPTIONS.some((o) => o.value === value) ? value : null;
}

function normalizeAverage(raw) {
  const value = String(raw || '').trim().toLowerCase();
  return AVERAGE_OPTIONS.some((o) => o.value === value) ? value : 'weighted';
}

function normalizeStringList(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.map((c) => String(c)).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(/[,;]/).map((c) => c.trim()).filter(Boolean);
  }
  return [];
}

function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const key = keys.find((k) => {
    const v = fd[k];
    return v != null && String(v).trim() !== '';
  });
  return key ? String(fd[key]).trim() : null;
}

function normalizeOptionalNumber(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

function prettifyKey(key) {
  const raw = String(key || '').replace(/_/g, ' ').replace(/-/g, ' ');
  if (!raw) return '';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatMetricValue(value) {
  if (value == null) return '—';
  if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
      return value.toExponential(3);
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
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

const evalConfig = computed(
  () => outputResponseData.value?.eval_config
    ?? outputResponseData.value?.evalConfig
    ?? null,
);

const metrics = computed(
  () => outputResponseData.value?.metrics
    ?? outputResponseData.value?.evaluation_metrics
    ?? {},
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
  () => evalConfig.value?.status === 'complete',
);

const evalStatusColor = computed(() => {
  const status = evalConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const parentTarget = computed(
  () => evalConfig.value?.target_column ?? null,
);

const parentTaskType = computed(
  () => normalizeTaskType(evalConfig.value?.task_type),
);

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const featureColumnOptions = computed(() => availableColumns.value
  .filter((col) => col !== targetColumn.value)
  .map((col) => ({ label: col, value: col })));

const taskTypeOptions = TASK_TYPE_OPTIONS;
const averageOptions = AVERAGE_OPTIONS;
const metricColumns = METRIC_COLUMNS;

const figureOptions = computed(() => Object.keys(plotlyFigures.value || {}).map((key) => ({
  label: prettifyKey(key),
  value: key,
})));

const targetColumnHint = computed(() => {
  if (parentTarget.value) {
    return `Leave empty to inherit "${parentTarget.value}" from eval/train config.`;
  }
  return 'Required unless inherited from model train config.';
});

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const canRun = computed(
  () => Boolean(
    hasUpstreamData.value
    && taskType.value
    && (targetColumn.value || parentTarget.value),
  ),
);

const metricRows = computed(() => {
  const obj = metrics.value;
  if (!obj || typeof obj !== 'object') return [];
  return Object.entries(obj).map(([metric, value]) => ({
    metric,
    value,
    formattedValue: formatMetricValue(value),
  }));
});

const figureRenderKey = computed(() => {
  const fig = activeFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      selected: selectedFigureKey.value,
      n: fig.data?.length ?? 0,
    });
  } catch {
    return 'plot';
  }
});

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  const target = pickFormString(fd, 'target_column', 'targetColumn');
  if (target && availableColumns.value.includes(target)) {
    targetColumn.value = target;
  }

  taskType.value = normalizeTaskType(fd.task_type ?? fd.taskType)
    ?? parentTaskType.value;

  featureColumns.value = normalizeStringList(
    fd.feature_columns ?? fd.featureColumns,
  ).filter((c) => availableColumns.value.includes(c));

  average.value = normalizeAverage(fd.average);

  modelFileIdOverride.value = normalizeOptionalNumber(
    fd.model_file_id ?? fd.modelFileId,
  );
  testParquetIdOverride.value = normalizeOptionalNumber(
    fd.test_parquet_file_id ?? fd.testParquetFileId,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    task_type: taskType.value,
    average: average.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  const resolvedTarget = targetColumn.value || parentTarget.value;
  if (resolvedTarget) payload.target_column = resolvedTarget;
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];
  if (modelFileIdOverride.value != null) payload.model_file_id = modelFileIdOverride.value;
  if (testParquetIdOverride.value != null) {
    payload.test_parquet_file_id = testParquetIdOverride.value;
  }

  return payload;
}

watch(
  () => ({ fd: nodeItem.value?.formData, cols: availableColumns.value }),
  ({ fd, cols }) => {
    if (!cols.length) return;
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(availableColumns, (cols) => {
  if (targetColumn.value && !cols.includes(targetColumn.value)) {
    targetColumn.value = null;
  }
  featureColumns.value = featureColumns.value.filter((c) => cols.includes(c));
});

watch(parentTarget, (target) => {
  if (!targetColumn.value && target && availableColumns.value.includes(target)) {
    targetColumn.value = target;
  }
}, { immediate: true });

watch(parentTaskType, (tt) => {
  if (!taskType.value && tt) taskType.value = tt;
}, { immediate: true });

watch(figureOptions, (options) => {
  if (!options.length) {
    selectedFigureKey.value = null;
    return;
  }
  if (!selectedFigureKey.value || !options.some((o) => o.value === selectedFigureKey.value)) {
    selectedFigureKey.value = options[0].value;
  }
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
      console.warn('[Evaluation] resize skipped', err);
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
    console.error('[Evaluation] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render evaluation chart' });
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
    // host may already be detached
  }
}

watch(figureRenderKey, (key) => {
  if (key) {
    renderPlot();
  } else {
    purgePlot();
  }
});

watch(plotHostRef, (el) => {
  if (el && activeFigure.value) {
    setupResizeObserver();
  }
});

onMounted(() => {
  if (activeFigure.value) {
    renderPlot();
  }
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
  if (!taskType.value) {
    $q.notify({ type: 'warning', message: 'Select task type (classification or regression)' });
    return;
  }

  if (!targetColumn.value && !parentTarget.value) {
    $q.notify({ type: 'warning', message: 'Select a target column (y)' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    await renderPlot();

    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Evaluation completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No evaluation results returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Evaluation failed',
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

.evaluation-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.evaluation-plot-heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.evaluation-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.evaluation-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.evaluation-plot-host--loading {
  opacity: 0.65;
}

.evaluation-metrics-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

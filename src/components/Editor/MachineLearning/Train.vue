<template>
  <div class="editor-node-panel train-node-container">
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
        Connect this node to a training dataset (typically
        <strong>Split Data</strong> train parquet) that has already run so target and feature
        columns are available.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Train dataset"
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
            Run the upstream node to load its preview here.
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
        class="train-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="model_training"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Train a LightGBM classifier or regressor on the connected <strong>train parquet</strong>
          only. Feature encoding belongs in <code>Preprocess</code>. Held-out evaluation belongs in
          a separate evaluate node.
        </div>
      </q-banner>

      <div class="column q-gutter-md q-mb-md">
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
              :hint="targetColumnHint"
            >
              <template #prepend>
                <q-icon name="flag" />
              </template>
            </q-select>
          </div>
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
          hint="Leave empty to use upstream ml_config.selected_features or all numeric columns."
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
        </q-select>

        <q-expansion-item
          dense
          dark
          icon="tune"
          label="LightGBM hyperparameters"
          header-class="train-expansion-header"
          default-opened
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.n_estimators"
                  type="number"
                  label="n_estimators"
                  dense
                  filled
                  dark
                  :min="1"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.learning_rate"
                  type="number"
                  label="learning_rate"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.01"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.max_depth"
                  type="number"
                  label="max_depth"
                  dense
                  filled
                  dark
                  hint="-1 = no limit"
                />
              </div>
            </div>

            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.num_leaves"
                  type="number"
                  label="num_leaves"
                  dense
                  filled
                  dark
                  :min="2"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.min_child_samples"
                  type="number"
                  label="min_child_samples"
                  dense
                  filled
                  dark
                  :min="1"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.subsample"
                  type="number"
                  label="subsample"
                  dense
                  filled
                  dark
                  :min="0"
                  :max="1"
                  step="0.05"
                />
              </div>
            </div>

            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.colsample_bytree"
                  type="number"
                  label="colsample_bytree"
                  dense
                  filled
                  dark
                  :min="0"
                  :max="1"
                  step="0.05"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model="classWeight"
                  label="class_weight (classification only)"
                  dense
                  filled
                  dark
                  clearable
                  hint="Leave empty for none."
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="randomState"
                  type="number"
                  label="random_state"
                  dense
                  filled
                  dark
                  hint="Default 42."
                />
              </div>
            </div>
          </div>
        </q-expansion-item>

        <q-expansion-item
          dense
          dark
          icon="bolt"
          label="Early stopping (optional)"
          header-class="train-expansion-header"
        >
          <div class="column q-gutter-sm q-pa-sm">
            <q-toggle
              v-model="useEarlyStopping"
              label="Use early stopping when a validation split is available"
              color="primary"
              dark
            />
            <q-input
              v-model.number="earlyStoppingRounds"
              type="number"
              label="early_stopping_rounds"
              dense
              filled
              dark
              :min="1"
              :disable="!useEarlyStopping"
              :hint="earlyStoppingHint"
            />
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run training"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <q-banner
        v-if="isPassThrough"
        dense
        rounded
        class="train-pass-through q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="info"
            color="grey-5"
          />
        </template>
        <div class="text-body2">
          Connected — train parquet is available, but the model has not been trained yet.
        </div>
      </q-banner>

      <template v-if="trainConfig && hasRunResult">
        <q-list
          dense
          bordered
          separator
          dark
          class="rounded-borders q-mb-md"
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Training summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="trainStatusColor">
                {{ trainConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Task</q-item-label>
              <q-item-label>{{ trainConfig.task_type ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Target</q-item-label>
              <q-item-label>{{ trainConfig.target_column ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Features</q-item-label>
              <q-item-label>{{ trainConfig.feature_names?.length ?? '—' }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="trainConfig.use_early_stopping">
            <q-item-section>
              <q-item-label caption>Early stopping</q-item-label>
              <q-item-label>
                Yes ({{ trainConfig.early_stopping_rounds }} rounds)
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="modelUrl">
            <q-item-section>
              <q-item-label caption>Model artifact</q-item-label>
              <q-item-label>
                <a
                  :href="modelUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="train-link"
                >
                  Download booster (.txt)
                </a>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="trainConfig.preprocessor_file_id">
            <q-item-section>
              <q-item-label caption>Preprocessor file id</q-item-label>
              <q-item-label>{{ trainConfig.preprocessor_file_id }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <section
        v-show="hasPlotlyFigure || running"
        class="train-plot-section q-mb-md"
      >
        <div class="train-plot-heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Feature importance</span>
        </div>
        <div
          ref="plotHostRef"
          class="train-plot-host"
          :class="{ 'train-plot-host--loading': running }"
        />
      </section>

      <q-table
        v-if="trainingMetricRows.length"
        title="Training metrics (fit diagnostics)"
        :rows="trainingMetricRows"
        :columns="trainingMetricColumns"
        row-key="metric"
        dense
        flat
        bordered
        dark
        class="train-metrics-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      >
        <template #body-cell-latest="props">
          <q-td :props="props">
            {{ formatScore(props.row.latest) }}
          </q-td>
        </template>
        <template #body-cell-best="props">
          <q-td :props="props">
            {{ formatScore(props.row.best) }}
          </q-td>
        </template>
      </q-table>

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
          name="model_training"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure training options and click <strong>Run training</strong> to fit LightGBM.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, reactive, onMounted, onBeforeUnmount, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';

defineOptions({ name: 'TrainNodePanel' });

const TASK_TYPE_OPTIONS = [
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const DEFAULT_HYPERPARAMS = {
  n_estimators: 100,
  learning_rate: 0.1,
  max_depth: -1,
  num_leaves: 31,
  min_child_samples: 20,
  subsample: 1.0,
  colsample_bytree: 1.0,
};

const TRAINING_METRIC_COLUMNS = [
  {
    name: 'metric', label: 'Metric', field: 'metric', align: 'left', sortable: true,
  },
  {
    name: 'points', label: 'Points', field: 'points', align: 'right', sortable: true,
  },
  {
    name: 'latest', label: 'Latest', field: 'latest', align: 'right', sortable: true,
  },
  {
    name: 'best', label: 'Best', field: 'best', align: 'right', sortable: true,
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
const randomState = ref(42);
const classWeight = ref(null);
const useEarlyStopping = ref(false);
const earlyStoppingRounds = ref(10);
const hyperparams = reactive({ ...DEFAULT_HYPERPARAMS });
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

const parentMlConfig = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  return rd?.ml_config ?? rd?.mlConfig ?? {};
});

const parentMlTarget = computed(
  () => parentMlConfig.value.target_column ?? parentMlConfig.value.targetColumn ?? null,
);

const parentMlTaskType = computed(
  () => parentMlConfig.value.task_type ?? parentMlConfig.value.taskType ?? null,
);

const hasValidationSplit = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  if (!rd) return false;
  const splitCfg = rd.split_config ?? rd.splitConfig ?? {};
  return Boolean(rd.test_parquet_file_id) && splitCfg.status === 'complete';
});

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const trainConfig = computed(
  () => outputResponseData.value?.train_config
    ?? outputResponseData.value?.trainConfig
    ?? null,
);

const trainingMetrics = computed(
  () => outputResponseData.value?.training_metrics ?? null,
);

const hasRunResult = computed(
  () => trainConfig.value?.status === 'complete',
);

const isPassThrough = computed(
  () => trainConfig.value?.status === 'not_executed',
);

const trainStatusColor = computed(() => {
  const status = trainConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const modelUrl = computed(
  () => outputResponseData.value?.model_file_url ?? null,
);

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const featureColumnOptions = computed(() => availableColumns.value
  .filter((col) => col !== targetColumn.value)
  .map((col) => ({ label: col, value: col })));

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const taskTypeOptions = TASK_TYPE_OPTIONS;
const trainingMetricColumns = TRAINING_METRIC_COLUMNS;

const targetColumnHint = computed(() => {
  if (parentMlTarget.value) {
    return `Leave empty to inherit "${parentMlTarget.value}" from upstream ml_config.`;
  }
  return 'Required unless inherited from upstream ml_config.';
});

const earlyStoppingHint = computed(() => {
  if (!useEarlyStopping.value) return 'Enable early stopping to configure rounds.';
  if (hasValidationSplit.value) {
    return 'Uses Split Data test parquet from the connected parent.';
  }
  return 'No completed test split found on parent — training will fit without validation.';
});

const canRun = computed(
  () => Boolean(
    hasUpstreamData.value
    && taskType.value
    && (targetColumn.value || parentMlTarget.value),
  ),
);

const trainingMetricRows = computed(() => {
  const evalHistory = trainingMetrics.value?.eval_history ?? {};
  const rows = [];
  Object.entries(evalHistory).forEach(([key, values]) => {
    if (!Array.isArray(values) || !values.length) return;
    const numeric = values
      .map((v) => (typeof v === 'number' ? v : Number(v)))
      .filter((v) => !Number.isNaN(v));
    const latest = numeric.length ? numeric[numeric.length - 1] : null;
    const best = numeric.length ? Math.min(...numeric) : null;
    rows.push({
      metric: key,
      points: values.length,
      latest,
      best,
    });
  });
  rows.sort((a, b) => a.metric.localeCompare(b.metric));
  return rows;
});

const plotlyFigure = computed(() => {
  const rd = outputResponseData.value;
  if (!rd || typeof rd !== 'object') return null;
  const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly ?? null;
  if (!fig || typeof fig !== 'object') return null;
  if (!Array.isArray(fig.data)) return null;
  return fig;
});

const hasPlotlyFigure = computed(() => plotlyFigure.value != null);

const plotFigureRenderKey = computed(() => {
  const fig = plotlyFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      n: fig.data?.length ?? 0,
      x: fig.data?.[0]?.x?.length ?? 0,
      y: fig.data?.[0]?.y?.length ?? 0,
    });
  } catch {
    return 'plot';
  }
});

function normalizeTaskType(raw) {
  const allowed = new Set(TASK_TYPE_OPTIONS.map((o) => o.value));
  const value = String(raw || '').trim().toLowerCase();
  return allowed.has(value) ? value : null;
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
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
}

function normalizeBool(raw, defaultValue) {
  if (raw == null) return defaultValue;
  if (raw === true || raw === false) return raw;
  if (typeof raw === 'number') return raw === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
}

function applyHyperparams(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  Object.keys(DEFAULT_HYPERPARAMS).forEach((key) => {
    const val = source[key];
    if (val != null && val !== '') {
      const n = Number(val);
      hyperparams[key] = Number.isNaN(n) ? source[key] : n;
    } else {
      hyperparams[key] = DEFAULT_HYPERPARAMS[key];
    }
  });
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  const target = pickFormString(fd, 'target_column', 'targetColumn');
  if (target && availableColumns.value.includes(target)) {
    targetColumn.value = target;
  }

  taskType.value = normalizeTaskType(fd.task_type ?? fd.taskType)
    ?? normalizeTaskType(parentMlTaskType.value);

  featureColumns.value = normalizeStringList(
    fd.feature_columns ?? fd.featureColumns,
  ).filter((c) => availableColumns.value.includes(c));

  if (fd.random_state != null || fd.randomState != null) {
    const n = Number(fd.random_state ?? fd.randomState);
    if (!Number.isNaN(n)) randomState.value = n;
  }

  classWeight.value = pickFormString(fd, 'class_weight', 'classWeight');

  useEarlyStopping.value = normalizeBool(
    fd.use_early_stopping ?? fd.useEarlyStopping,
    false,
  );

  if (fd.early_stopping_rounds != null || fd.earlyStoppingRounds != null) {
    const n = Number(fd.early_stopping_rounds ?? fd.earlyStoppingRounds);
    earlyStoppingRounds.value = Number.isNaN(n) || n < 1 ? 10 : n;
  }

  applyHyperparams(fd.hyperparameters ?? fd);

  Object.keys(DEFAULT_HYPERPARAMS).forEach((key) => {
    if (fd[key] != null && fd[key] !== '') {
      const n = Number(fd[key]);
      hyperparams[key] = Number.isNaN(n) ? fd[key] : n;
    }
  });
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    task_type: taskType.value,
    random_state: randomState.value,
    use_early_stopping: useEarlyStopping.value,
    early_stopping_rounds: earlyStoppingRounds.value,
    ...hyperparams,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  const target = targetColumn.value || parentMlTarget.value;
  if (target) payload.target_column = target;

  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];

  if (taskType.value === 'classification' && classWeight.value) {
    payload.class_weight = classWeight.value;
  }

  const pid = outputResponseData.value?.preprocessor_file_id
    ?? outputResponseData.value?.preprocessorFileId
    ?? trainConfig.value?.preprocessor_file_id
    ?? null;
  if (pid != null) payload.preprocessor_file_id = pid;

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

watch(parentMlTarget, (target) => {
  if (!targetColumn.value && target && availableColumns.value.includes(target)) {
    targetColumn.value = target;
  }
}, { immediate: true });

watch(parentMlTaskType, (tt) => {
  if (!taskType.value) {
    const normalized = normalizeTaskType(tt);
    if (normalized) taskType.value = normalized;
  }
}, { immediate: true });

function formatScore(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
      return value.toExponential(3);
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function schedulePlotResize(el) {
  if (!el || resizeRafId != null) return;
  resizeRafId = requestAnimationFrame(async () => {
    resizeRafId = null;
    if (!plotHostRef.value || !hasPlotlyFigure.value) return;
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
      console.warn('[Train] resize skipped', err);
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
  const fig = plotlyFigure.value;
  const el = plotHostRef.value;
  if (!fig || !el || renderInProgress) return;

  renderInProgress = true;
  await nextTick();

  const layout = {
    ...fig.layout,
    autosize: true,
    paper_bgcolor: fig.layout?.paper_bgcolor ?? 'rgba(0,0,0,0)',
    plot_bgcolor: fig.layout?.plot_bgcolor ?? 'rgba(0,0,0,0)',
  };

  try {
    const Plotly = await getPlotly();
    await Plotly.react(el, fig.data, layout, PLOTLY_CONFIG);
    lastObservedSize = { w: 0, h: 0 };
    schedulePlotResize(el);
  } catch (err) {
    console.error('[Train] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render feature importance chart' });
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

watch(plotFigureRenderKey, (key) => {
  if (key) {
    renderPlot();
  } else {
    purgePlot();
  }
});

watch(plotHostRef, (el) => {
  if (el && hasPlotlyFigure.value) {
    setupResizeObserver();
  }
});

onMounted(() => {
  if (hasPlotlyFigure.value) {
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

  if (!targetColumn.value && !parentMlTarget.value) {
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
      $q.notify({ type: 'positive', message: 'Training completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No training results returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Training failed',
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

.train-banner,
.train-pass-through {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.train-pass-through {
  background: rgba(148, 163, 184, 0.08);
  border-color: rgba(148, 163, 184, 0.2);
}

.train-banner :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.train-expansion-header {
  color: #e2e8f0;
}

.train-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.train-plot-heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.train-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.train-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.train-plot-host--loading {
  opacity: 0.65;
}

.train-metrics-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

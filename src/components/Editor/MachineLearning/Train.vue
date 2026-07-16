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
        Connect this node to training data (typically from <strong>Split Data</strong>) that
        has already run so target and feature columns are available.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Train dataset"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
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
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="model_training"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Train a LightGBM model on the connected training data only. Select features in
          Feature Select and prepare columns in Preprocess. Evaluate on holdout data in a
          separate evaluation step.
        </p>
      </div>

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

        <q-expansion-item
          dense
          dark
          icon="tune"
          label="LightGBM hyperparameters"
          header-class="train-expansion-header"
          default-opened
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="text-caption text-grey-5">
              Tune how the model learns. Defaults are fine for most datasets.
            </div>
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.n_estimators"
                  type="number"
                  label="n_estimators"
                  dense
                  filled
                  dark
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.n_estimators"
                  hint="Number of decision trees. More trees can fit better but train longer."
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
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.learning_rate"
                  step="0.01"
                  hint="How much each tree changes the prediction. Lower = slower, often safer."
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
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.max_depth"
                  hint="Maximum tree depth. -1 = no limit; lower values reduce overfitting."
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
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.num_leaves"
                  hint="Maximum leaves per tree. Higher values allow more complex patterns."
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
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.min_child_samples"
                  hint="Minimum rows in a leaf. Higher values smooth the model."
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
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.subsample"
                  step="0.05"
                  hint="Fraction of rows used per tree (0–1). Below 1 can reduce overfitting."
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
                  hide-bottom-space
                  :max="HYPERPARAM_MAX.colsample_bytree"
                  step="0.05"
                  hint="Fraction of columns used per tree (0–1). Below 1 can reduce overfitting."
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model="classWeight"
                  label="class_weight (classification only)"
                  placeholder="balanced"
                  dense
                  filled
                  dark
                  clearable
                  hide-bottom-space
                  hint="Enter balanced to up-weight rare classes. Leave empty for equal weight."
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
                  hide-bottom-space
                  hint="Random seed so runs are reproducible. Default 42."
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
              hide-bottom-space
              :min="1"
              :disable="!useEarlyStopping"
              :hint="earlyStoppingRoundsHint"
            />
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply training"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <div
        v-if="isPassThrough"
        class="editor-node-intro editor-node-intro--info q-mb-md"
      >
        <q-icon
          name="info"
          color="grey-5"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Connected — training data is available, but the model has not been trained yet.
        </p>
      </div>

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
        </q-list>
      </template>

      <section
        v-show="hasPlotlyFigure || running"
        class="train-plot-section q-mb-md"
      >
        <div class="text-subtitle2 text-weight-medium row items-center no-wrap q-mb-xs">
          <q-icon
            name="show_chart"
            size="sm"
            class="q-mr-xs"
          />
          <span>Training learning curve</span>
          <q-chip
            v-if="chartMetaLabel"
            dense
            outline
            color="primary"
            class="q-ml-sm"
          >
            {{ chartMetaLabel }}
          </q-chip>
          <q-space />
          <q-btn
            v-if="hasPlotlyFigure"
            flat
            dense
            no-caps
            color="primary"
            icon="open_in_new"
            label="Expand"
            class="train-expand-btn"
            @click="openChartPreview"
          >
            <q-tooltip>Open chart in a larger view</q-tooltip>
          </q-btn>
        </div>
        <div
          v-if="hasPlotlyFigure"
          class="text-caption text-grey-5 q-mb-xs"
        >
          Each line tracks a metric per boosting round — for example,
          <strong>train_binary_logloss</strong> is classification error on the training set
          (lower is better).
          Use <strong>Feature Rank</strong> after training for feature importance.
        </div>
        <div
          ref="plotHostRef"
          class="train-plot-host"
          :class="{ 'train-plot-host--loading': running }"
        />
      </section>

      <q-dialog
        v-model="chartPreviewOpen"
        :maximized="chartPreviewMaximized"
        transition-show="slide-up"
        transition-hide="slide-down"
        class="train-preview-dialog"
      >
        <q-card
          class="node-info-dialog"
          :class="{ 'node-info-dialog--maximized': chartPreviewMaximized }"
        >
          <q-bar class="node-info-dialog__bar">
            <q-space />
            <q-btn
              dense
              flat
              :icon="chartPreviewMaximized ? 'filter_none' : 'crop_square'"
              @click="chartPreviewMaximized = !chartPreviewMaximized"
            >
              <q-tooltip class="bg-white text-primary">
                {{ chartPreviewMaximized ? 'Restore down' : 'Maximize' }}
              </q-tooltip>
            </q-btn>
            <q-btn
              dense
              flat
              icon="close"
              @click="chartPreviewOpen = false"
            >
              <q-tooltip class="bg-white text-primary">Close</q-tooltip>
            </q-btn>
          </q-bar>

          <q-card-section class="node-info-dialog__head">
            <div class="node-info-dialog__kicker">Chart preview</div>
            <div class="node-info-dialog__title node-info-dialog__title-row">
              <q-icon
                name="insights"
                size="sm"
              />
              <span>Training learning curve</span>
              <q-chip
                v-if="chartMetaLabel"
                dense
                outline
                color="primary"
              >
                {{ chartMetaLabel }}
              </q-chip>
            </div>
          </q-card-section>

          <q-card-section class="node-info-dialog__body">
            <div
              ref="plotDialogHostRef"
              class="train-plot-host train-plot-host--dialog"
            />
          </q-card-section>
        </q-card>
      </q-dialog>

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
        <template #body-cell-description="props">
          <q-td :props="props" class="train-metrics-table__description">
            {{ props.row.description }}
          </q-td>
        </template>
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
          Configure training options and click <strong>Apply training</strong> to fit LightGBM.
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
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage, normalizeBool } from 'src/utils/editorNodeUtils';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';
import { patchTrainPlotLayout } from './utils/trainChartConfig.js';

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

/** VPS-safe upper bounds (4 GB RAM, ~100k rows). */
const HYPERPARAM_MAX = {
  n_estimators: 1000,
  learning_rate: 0.01,
  max_depth: 15,
  num_leaves: 255,
  min_child_samples: 5,
  subsample: 1,
  colsample_bytree: 1,
};

const TRAINING_METRIC_COLUMNS = [
  {
    name: 'metric', label: 'Metric', field: 'metric', align: 'left', sortable: true,
  },
  {
    name: 'description',
    label: 'What it means',
    field: 'description',
    align: 'left',
    style: 'white-space: normal',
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

const TRAINING_METRIC_DATASET_LABELS = {
  train: 'Training data',
  valid: 'Holdout validation data',
};

const TRAINING_METRIC_NAME_LABELS = {
  binary_logloss: 'Binary log loss — classification error (lower is better)',
  multi_logloss: 'Multi-class log loss (lower is better)',
  l2: 'Mean squared error (lower is better)',
  rmse: 'Root mean squared error (lower is better)',
  l1: 'Mean absolute error (lower is better)',
  huber: 'Huber loss — robust regression error (lower is better)',
  fair: 'Fair loss (lower is better)',
  poisson: 'Poisson deviance (lower is better)',
  gamma: 'Gamma deviance (lower is better)',
  tweedie: 'Tweedie deviance (lower is better)',
  ndcg: 'Ranking quality (higher is better)',
  map: 'Mean average precision (higher is better)',
};

function describeTrainingMetricKey(key) {
  const raw = String(key || '').trim();
  if (!raw) return 'LightGBM training metric';
  const underscore = raw.indexOf('_');
  if (underscore < 0) return raw.replace(/_/g, ' ');
  const dataset = raw.slice(0, underscore);
  const metric = raw.slice(underscore + 1);
  const datasetLabel = TRAINING_METRIC_DATASET_LABELS[dataset]
    ?? `${dataset} data`;
  const metricLabel = TRAINING_METRIC_NAME_LABELS[metric]
    ?? metric.replace(/_/g, ' ');
  return `${datasetLabel} · ${metricLabel}`;
}

const PLOTLY_CONFIG = {
  responsive: true,
  displayModeBar: true,
  displaylogo: false,
};

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const targetColumn = ref(null);
const taskType = ref(null);
const randomState = ref(42);
const classWeight = ref(null);
const useEarlyStopping = ref(false);
const earlyStoppingRounds = ref(10);
const hyperparams = reactive({ ...DEFAULT_HYPERPARAMS });
const running = ref(false);
const chartPreviewOpen = ref(false);
const chartPreviewMaximized = ref(false);
const plotHostRef = ref(null);
const plotDialogHostRef = ref(null);

let resizeObserver = null;
let dialogResizeObserver = null;
let resizeRafId = null;
let dialogResizeRafId = null;
let lastObservedSize = { w: 0, h: 0 };
let lastDialogObservedSize = { w: 0, h: 0 };
let renderInProgress = false;
let renderQueued = false;
let dialogRenderInProgress = false;
let dialogRenderQueued = false;
let lastPatchedLayout = null;
let plotlyModule = null;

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

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const chartMetaLabel = computed(() => {
  const history = trainingMetrics.value?.eval_history ?? {};
  const series = Object.keys(history).length;
  if (!series) return '';
  const best = trainingMetrics.value?.best_iteration;
  if (best != null && best > 0) return `best round ${best} · ${series} series`;
  return `${series} series`;
});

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
    return `Leave empty to inherit "${parentMlTarget.value}" from the previous step.`;
  }
  return 'Required unless inherited from the previous step.';
});

const earlyStoppingRoundsHint = computed(() => {
  if (!useEarlyStopping.value) {
    return 'Stop training when the validation score stops improving.';
  }
  const rounds = 'Stop if validation does not improve for this many rounds.';
  if (hasValidationSplit.value) {
    return `${rounds} Uses holdout data from Split Data.`;
  }
  return `${rounds} No holdout split found — early stopping will not run.`;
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
      description: describeTrainingMetricKey(key),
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
      xLen: fig.data?.[0]?.x?.length ?? 0,
      yLen: fig.data?.[0]?.y?.length ?? 0,
      features: trainConfig.value?.feature_names?.length ?? 0,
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

function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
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

function buildPlotLayout(fig) {
  const layout = fig.layout ?? {};
  const base = {
    ...layout,
    autosize: true,
    paper_bgcolor: layout.paper_bgcolor ?? 'rgba(0,0,0,0)',
    plot_bgcolor: layout.plot_bgcolor ?? 'rgba(0,0,0,0)',
  };
  return patchTrainPlotLayout(base, fig);
}

function cleanupModebars(el) {
  const modebars = el.querySelectorAll('.modebar');
  for (let i = 1; i < modebars.length; i += 1) {
    modebars[i].remove();
  }
}

async function applyPatchedLayoutChrome(el, Plotly) {
  if (!lastPatchedLayout?.margin) return;
  try {
    await Plotly.relayout(el, {
      margin: lastPatchedLayout.margin,
      title: lastPatchedLayout.title,
      legend: lastPatchedLayout.legend,
    });
  } catch (err) {
    console.warn('[Train] layout relayout skipped', err);
  }
}

async function reactFigureToElement(el) {
  const fig = plotlyFigure.value;
  if (!fig || !el) return;

  const Plotly = await getPlotly();
  const layout = buildPlotLayout(fig);
  lastPatchedLayout = layout;
  Plotly.purge(el);
  await Plotly.react(el, fig.data, layout, PLOTLY_CONFIG);
  cleanupModebars(el);
  await applyPatchedLayoutChrome(el, Plotly);
}

function schedulePlotResize(el, {
  hostRef,
  rafIdRef,
  lastSizeRef,
  setResizeRafId,
}) {
  if (!el || rafIdRef != null) return;
  setResizeRafId(requestAnimationFrame(async () => {
    setResizeRafId(null);
    if (!hostRef.value || !plotlyFigure.value) return;
    const { width, height } = el.getBoundingClientRect();
    const w = Math.round(width);
    const h = Math.round(height);
    if (w < 2 || h < 2) return;
    if (w === lastSizeRef.w && h === lastSizeRef.h) return;
    lastSizeRef.w = w;
    lastSizeRef.h = h;
    try {
      const Plotly = await getPlotly();
      Plotly.Plots.resize(el);
      await applyPatchedLayoutChrome(el, Plotly);
    } catch (err) {
      console.warn('[Train] resize skipped', err);
    }
  }));
}

function scheduleMainPlotResize(el) {
  schedulePlotResize(el, {
    hostRef: plotHostRef,
    rafIdRef: resizeRafId,
    lastSizeRef: lastObservedSize,
    setResizeRafId: (id) => { resizeRafId = id; },
  });
}

function scheduleDialogPlotResize(el) {
  schedulePlotResize(el, {
    hostRef: plotDialogHostRef,
    rafIdRef: dialogResizeRafId,
    lastSizeRef: lastDialogObservedSize,
    setResizeRafId: (id) => { dialogResizeRafId = id; },
  });
}

function setupResizeObserver() {
  if (typeof ResizeObserver === 'undefined' || !plotHostRef.value) return;
  resizeObserver?.disconnect();
  lastObservedSize = { w: 0, h: 0 };
  resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry?.target || renderInProgress) return;
    scheduleMainPlotResize(entry.target);
  });
  resizeObserver.observe(plotHostRef.value);
}

function setupDialogResizeObserver() {
  if (typeof ResizeObserver === 'undefined' || !plotDialogHostRef.value) return;
  dialogResizeObserver?.disconnect();
  lastDialogObservedSize = { w: 0, h: 0 };
  dialogResizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry?.target || dialogRenderInProgress) return;
    scheduleDialogPlotResize(entry.target);
  });
  dialogResizeObserver.observe(plotDialogHostRef.value);
}

async function renderPlotToHost(el, {
  inProgressFlag,
  queuedFlag,
  setInProgress,
  setQueued,
}) {
  if (!el) return;
  if (inProgressFlag()) {
    setQueued(true);
    return;
  }

  setInProgress(true);
  setQueued(false);
  await nextTick();

  try {
    await reactFigureToElement(el);
  } catch (err) {
    console.error('[Train] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render training learning curve' });
  } finally {
    setInProgress(false);
    if (queuedFlag()) {
      setQueued(false);
      await renderPlotToHost(el, {
        inProgressFlag,
        queuedFlag,
        setInProgress,
        setQueued,
      });
    }
  }
}

async function renderPlot() {
  await renderPlotToHost(plotHostRef.value, {
    inProgressFlag: () => renderInProgress,
    queuedFlag: () => renderQueued,
    setInProgress: (v) => { renderInProgress = v; },
    setQueued: (v) => { renderQueued = v; },
  });
}

async function renderDialogPlot() {
  await renderPlotToHost(plotDialogHostRef.value, {
    inProgressFlag: () => dialogRenderInProgress,
    queuedFlag: () => dialogRenderQueued,
    setInProgress: (v) => { dialogRenderInProgress = v; },
    setQueued: (v) => { dialogRenderQueued = v; },
  });
}

function openChartPreview() {
  chartPreviewOpen.value = true;
}

async function purgePlotHost(el) {
  if (!el) return;
  try {
    const Plotly = await getPlotly();
    Plotly.purge(el);
  } catch {
    // host may already be detached
  }
}

async function purgePlot() {
  await purgePlotHost(plotHostRef.value);
}

async function purgeDialogPlot() {
  await purgePlotHost(plotDialogHostRef.value);
}

watch(plotFigureRenderKey, (key) => {
  if (key) {
    renderPlot();
    if (chartPreviewOpen.value) {
      renderDialogPlot();
    }
  } else if (!running.value) {
    purgePlot();
    if (!chartPreviewOpen.value) {
      purgeDialogPlot();
    }
  }
}, { immediate: true });

watch(plotHostRef, (el) => {
  if (el) {
    setupResizeObserver();
  }
});

watch(plotDialogHostRef, (el) => {
  if (el && chartPreviewOpen.value) {
    setupDialogResizeObserver();
    renderDialogPlot();
  }
});

watch(chartPreviewOpen, async (open) => {
  if (open) {
    await nextTick();
    await renderDialogPlot();
    setupDialogResizeObserver();
    return;
  }
  chartPreviewMaximized.value = false;
  dialogResizeObserver?.disconnect();
  dialogResizeObserver = null;
  if (dialogResizeRafId != null) {
    cancelAnimationFrame(dialogResizeRafId);
    dialogResizeRafId = null;
  }
  await purgeDialogPlot();
});

watch(chartPreviewMaximized, async () => {
  if (!chartPreviewOpen.value || !plotDialogHostRef.value) return;
  lastDialogObservedSize = { w: 0, h: 0 };
  await nextTick();
  scheduleDialogPlotResize(plotDialogHostRef.value);
});

onMounted(() => {
  setupResizeObserver();
  if (plotlyFigure.value) {
    renderPlot();
  }
});

onBeforeUnmount(() => {
  if (resizeRafId != null) {
    cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
  if (dialogResizeRafId != null) {
    cancelAnimationFrame(dialogResizeRafId);
    dialogResizeRafId = null;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  dialogResizeObserver?.disconnect();
  dialogResizeObserver = null;
  purgePlot();
  purgeDialogPlot();
});

async function handleRun() {
  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await nextTick();
    await renderPlot();
    if (chartPreviewOpen.value) {
      await renderDialogPlot();
    }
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

function resetLocalState() {
  targetColumn.value = null;
  taskType.value = null;
  randomState.value = 42;
  classWeight.value = null;
  useEarlyStopping.value = false;
  earlyStoppingRounds.value = 10;
  Object.assign(hyperparams, { ...DEFAULT_HYPERPARAMS });
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState,
  buildFormPayload: () => buildFormData(),
  isBusy: running,
});

defineExpose({
  clearConfiguration,
});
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

.train-expansion-header {
  color: #e2e8f0;
}

.train-expand-btn {
  flex-shrink: 0;
}

.train-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.train-plot-host {
  position: relative;
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;

  :deep(.modebar) {
    position: absolute !important;
    top: 0 !important;
    right: 0 !important;
    left: auto !important;
    bottom: auto !important;
    transform: none !important;
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    background: transparent !important;
  }

  :deep(.modebar-group) {
    display: inline-flex !important;
    flex-direction: row !important;
    float: none !important;
    background: transparent !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  :deep(.modebar-btn) {
    background: transparent !important;
  }
}

.train-plot-host--loading {
  opacity: 0.65;
}

.train-plot-host--dialog {
  flex: 1 1 auto;
  min-height: min(360px, 50vh);
  width: 100%;
}

.train-metrics-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

.train-metrics-table__description {
  max-width: 280px;
  line-height: 1.35;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}
</style>

<style lang="scss">
.train-preview-dialog .q-dialog__inner {
  z-index: 7000;
}
</style>

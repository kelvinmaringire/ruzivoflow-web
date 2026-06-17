<template>
  <div class="editor-node-panel cross-validation-node-container">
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
        Connect this node to preprocessed modeling data (Preprocess, Feature Select, Split Data,
        or similar) so features and target are available for cross-validation.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Source table"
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
        class="cross-validation-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="grid_view"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Score LightGBM with scikit-learn cross-validation on the connected parquet.
          Uses <code>cross_validate</code> by default or manual per-fold fits. Does not
          persist a final model.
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

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="cvMethod"
              :options="cvMethodOptions"
              label="CV method"
              emit-value
              map-options
              dense
              filled
              dark
            >
              <template #prepend>
                <q-icon name="shuffle" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="nSplits"
              type="number"
              label="Number of folds"
              dense
              filled
              dark
              :min="2"
              hint="Default 5 (StratifiedKFold or KFold)."
            >
              <template #prepend>
                <q-icon name="layers" />
              </template>
            </q-input>
          </div>
        </div>

        <div class="row q-col-gutter-sm items-center">
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="shuffle"
              label="Shuffle folds"
              color="primary"
              dark
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="randomState"
              type="number"
              label="Random state"
              dense
              filled
              dark
              hint="Default 42 for reproducible folds."
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="showBoxPlot"
              label="Show box plot"
              color="primary"
              dark
            />
          </div>
        </div>

        <q-select
          v-model="scoring"
          :options="scoringOptions"
          label="Scoring metrics"
          multiple
          use-chips
          emit-value
          map-options
          dense
          filled
          dark
          :hint="scoringHint"
        >
          <template #prepend>
            <q-icon name="score" />
          </template>
        </q-select>

        <q-expansion-item
          dense
          dark
          icon="tune"
          label="LightGBM hyperparameters"
          header-class="cross-validation-expansion-header"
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
                  v-model.number="hyperparams.reg_alpha"
                  type="number"
                  label="reg_alpha"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.1"
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="hyperparams.reg_lambda"
                  type="number"
                  label="reg_lambda"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.1"
                />
              </div>
            </div>
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run cross-validation"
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
        class="cross-validation-pass-through q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="info"
            color="grey-5"
          />
        </template>
        <div class="text-body2">
          Connected — upstream data is available, but cross-validation has not run yet.
        </div>
      </q-banner>

      <template v-if="cvConfig && hasRunResult">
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
                CV summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="cvStatusColor">
                {{ cvConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Task</q-item-label>
              <q-item-label>{{ cvConfig.task_type }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Target</q-item-label>
              <q-item-label>{{ cvConfig.target_column }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Method</q-item-label>
              <q-item-label>{{ cvConfig.cv_method }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Folds</q-item-label>
              <q-item-label>{{ cvConfig.n_splits }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Samples</q-item-label>
              <q-item-label>{{ cvConfig.n_samples ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Features</q-item-label>
              <q-item-label>{{ cvConfig.feature_names?.length ?? '—' }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <section
        v-if="showBoxPlot && (hasPlotlyFigure || running)"
        class="cross-validation-plot-section q-mb-md"
      >
        <div class="cross-validation-plot-heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Fold score box plot</span>
        </div>
        <div
          ref="plotHostRef"
          class="cross-validation-plot-host"
          :class="{ 'cross-validation-plot-host--loading': running }"
        />
      </section>

      <q-table
        v-if="metricRows.length"
        title="CV metrics"
        :rows="metricRows"
        :columns="metricColumns"
        row-key="metric"
        dense
        flat
        bordered
        dark
        class="cross-validation-metrics-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      >
        <template #body-cell-mean="props">
          <q-td :props="props">
            {{ formatScore(props.row.mean) }}
          </q-td>
        </template>
        <template #body-cell-std="props">
          <q-td :props="props">
            {{ formatScore(props.row.std) }}
          </q-td>
        </template>
        <template #body-cell-fold_scores="props">
          <q-td :props="props">
            <span class="text-caption">
              {{ props.row.fold_scores.map(formatScore).join(', ') }}
            </span>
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
          name="grid_view"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Set task type and scoring metrics, then click <strong>Run cross-validation</strong>.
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

defineOptions({ name: 'CrossValidationNodePanel' });

const TASK_TYPE_OPTIONS = [
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const CV_METHOD_OPTIONS = [
  { label: 'sklearn cross_validate', value: 'cross_validate' },
  { label: 'Manual per-fold fit', value: 'manual' },
];

const CLASSIFICATION_SCORING = [
  { label: 'Accuracy', value: 'accuracy' },
  { label: 'F1 (weighted)', value: 'f1_weighted' },
  { label: 'F1 (macro)', value: 'f1_macro' },
  { label: 'Precision (weighted)', value: 'precision_weighted' },
  { label: 'Recall (weighted)', value: 'recall_weighted' },
  { label: 'ROC AUC', value: 'roc_auc' },
];

const REGRESSION_SCORING = [
  { label: 'R²', value: 'r2' },
  { label: 'Neg MSE', value: 'neg_mean_squared_error' },
  { label: 'Neg RMSE', value: 'neg_root_mean_squared_error' },
  { label: 'Neg MAE', value: 'neg_mean_absolute_error' },
];

const DEFAULT_HYPERPARAMS = {
  n_estimators: 100,
  learning_rate: 0.1,
  max_depth: -1,
  num_leaves: 31,
  min_child_samples: 20,
  subsample: 1,
  colsample_bytree: 1,
  reg_alpha: 0,
  reg_lambda: 0,
};

const METRIC_COLUMNS = [
  {
    name: 'metric', label: 'Metric', field: 'metric', align: 'left', sortable: true,
  },
  {
    name: 'mean', label: 'Mean', field: 'mean', align: 'right', sortable: true,
  },
  {
    name: 'std', label: 'Std', field: 'std', align: 'right', sortable: true,
  },
  {
    name: 'fold_scores', label: 'Fold scores', field: 'fold_scores', align: 'left',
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
const cvMethod = ref('cross_validate');
const nSplits = ref(5);
const shuffle = ref(false);
const randomState = ref(42);
const scoring = ref([]);
const showBoxPlot = ref(true);
const hyperparams = reactive({ ...DEFAULT_HYPERPARAMS });
const running = ref(false);
const plotHostRef = ref(null);

let resizeObserver = null;
let resizeRafId = null;
let lastObservedSize = { w: 0, h: 0 };
let renderInProgress = false;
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

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const cvConfig = computed(
  () => outputResponseData.value?.cv_config
    ?? outputResponseData.value?.cvConfig
    ?? null,
);

const cvMetrics = computed(
  () => outputResponseData.value?.cv_metrics
    ?? outputResponseData.value?.cvMetrics
    ?? {},
);

const hasRunResult = computed(
  () => cvConfig.value?.status === 'complete',
);

const isPassThrough = computed(
  () => cvConfig.value?.status === 'not_executed',
);

const cvStatusColor = computed(() => {
  const status = cvConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const metricRows = computed(() => Object.entries(cvMetrics.value).map(
  ([metric, payload]) => ({
    metric,
    mean: payload?.mean,
    std: payload?.std,
    fold_scores: payload?.fold_scores ?? [],
  }),
));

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
      metrics: metricRows.value.map((r) => r.metric).join(','),
    });
  } catch {
    return 'plot';
  }
});

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const featureColumnOptions = computed(() => availableColumns.value
  .filter((col) => col !== targetColumn.value)
  .map((col) => ({ label: col, value: col })));

const taskTypeOptions = TASK_TYPE_OPTIONS;
const cvMethodOptions = CV_METHOD_OPTIONS;
const metricColumns = METRIC_COLUMNS;

const scoringOptions = computed(() => {
  if (taskType.value === 'regression') return REGRESSION_SCORING;
  if (taskType.value === 'classification') return CLASSIFICATION_SCORING;
  return [...CLASSIFICATION_SCORING, ...REGRESSION_SCORING];
});

const scoringHint = computed(() => {
  if (taskType.value === 'classification') {
    return 'Default: accuracy, f1_weighted.';
  }
  if (taskType.value === 'regression') {
    return 'Default: r2, neg_mean_absolute_error.';
  }
  return 'Select task type to filter metrics.';
});

const targetColumnHint = computed(() => {
  if (parentMlTarget.value) {
    return `Leave empty to inherit "${parentMlTarget.value}" from upstream ml_config.`;
  }
  return 'Required unless inherited from upstream ml_config.';
});

const canRun = computed(
  () => Boolean(
    hasUpstreamData.value
    && taskType.value
    && (targetColumn.value || parentMlTarget.value),
  ),
);

function normalizeTaskType(raw) {
  const allowed = new Set(TASK_TYPE_OPTIONS.map((o) => o.value));
  const value = String(raw || '').trim().toLowerCase();
  return allowed.has(value) ? value : null;
}

function normalizeCvMethod(raw) {
  const value = String(raw || 'cross_validate').trim().toLowerCase();
  if (['sklearn', 'cv', 'auto'].includes(value)) return 'cross_validate';
  return value === 'manual' ? 'manual' : 'cross_validate';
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

function defaultScoringForTask(tt) {
  if (tt === 'classification') return ['accuracy', 'f1_weighted'];
  if (tt === 'regression') return ['r2', 'neg_mean_absolute_error'];
  return [];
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

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    task_type: taskType.value,
    cv_method: cvMethod.value,
    n_splits: nSplits.value,
    shuffle: shuffle.value,
    random_state: randomState.value,
    show_box_plot: showBoxPlot.value,
    ...hyperparams,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (targetColumn.value) payload.target_column = targetColumn.value;
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];
  if (scoring.value.length) payload.scoring = [...scoring.value];

  return payload;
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

  cvMethod.value = normalizeCvMethod(fd.cv_method ?? fd.cvMethod ?? fd.method);

  if (fd.n_splits != null || fd.nSplits != null || fd.cv != null) {
    const n = Number(fd.n_splits ?? fd.nSplits ?? fd.cv);
    nSplits.value = Number.isNaN(n) || n < 2 ? 5 : n;
  }

  shuffle.value = normalizeBool(fd.shuffle, false);

  if (fd.random_state != null || fd.randomState != null) {
    const n = Number(fd.random_state ?? fd.randomState);
    if (!Number.isNaN(n)) randomState.value = n;
  }

  showBoxPlot.value = normalizeBool(
    fd.show_box_plot ?? fd.showBoxPlot,
    true,
  );

  const restoredScoring = normalizeStringList(fd.scoring ?? fd.metrics ?? fd.scorers);
  scoring.value = restoredScoring.length
    ? restoredScoring
    : defaultScoringForTask(taskType.value);

  applyHyperparams(fd.hyperparameters ?? fd);

  Object.keys(DEFAULT_HYPERPARAMS).forEach((key) => {
    if (fd[key] != null && fd[key] !== '') {
      const n = Number(fd[key]);
      hyperparams[key] = Number.isNaN(n) ? fd[key] : n;
    }
  });
}

watch(
  () => ({
    fd: nodeItem.value?.formData,
    cols: availableColumns.value,
  }),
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

watch(taskType, (tt, prev) => {
  if (!tt || tt === prev) return;
  const allowed = new Set(
    (tt === 'classification' ? CLASSIFICATION_SCORING : REGRESSION_SCORING).map((o) => o.value),
  );
  const filtered = scoring.value.filter((s) => allowed.has(s));
  scoring.value = filtered.length ? filtered : defaultScoringForTask(tt);
});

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
      console.warn('[CrossValidation] resize skipped', err);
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
    console.error('[CrossValidation] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render CV box plot' });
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
  if (key && showBoxPlot.value) {
    renderPlot();
  } else {
    purgePlot();
  }
});

watch(plotHostRef, (el) => {
  if (el && hasPlotlyFigure.value && showBoxPlot.value) {
    setupResizeObserver();
  }
});

onMounted(() => {
  if (hasPlotlyFigure.value && showBoxPlot.value) {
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

  if (!nSplits.value || nSplits.value < 2) {
    $q.notify({ type: 'warning', message: 'Number of folds must be at least 2' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    if (showBoxPlot.value) {
      await renderPlot();
    }
    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Cross-validation completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No CV results returned' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Cross-validation failed' });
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

.cross-validation-banner,
.cross-validation-pass-through {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.cross-validation-pass-through {
  background: rgba(148, 163, 184, 0.08);
  border-color: rgba(148, 163, 184, 0.2);
}

.cross-validation-banner :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.cross-validation-expansion-header {
  color: #e2e8f0;
}

.cross-validation-plot-heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.cross-validation-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.cross-validation-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.cross-validation-plot-host--loading {
  opacity: 0.65;
}

.cross-validation-metrics-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

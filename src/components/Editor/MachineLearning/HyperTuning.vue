<template>
  <div class="editor-node-panel hyper-tuning-node-container">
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
        or similar) so features and target are available for hyperparameter search.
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
        class="hyper-tuning-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="tune"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Search a capped LightGBM parameter grid with
          <code>GridSearchCV</code> or <code>RandomizedSearchCV</code>, save the best booster,
          and return CV scores. Row count and grid size are limited for safety.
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
              v-model="searchMethod"
              :options="searchMethodOptions"
              label="Search method"
              emit-value
              map-options
              dense
              filled
              dark
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="scoring"
              :options="scoringOptions"
              label="Scoring metric"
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
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="nSplits"
              type="number"
              label="CV folds"
              dense
              filled
              dark
              :min="2"
              hint="Default 3."
            />
          </div>
          <div
            v-if="searchMethod === 'randomized'"
            class="col-12 col-sm-4"
          >
            <q-input
              v-model.number="nIter"
              type="number"
              label="n_iter"
              dense
              filled
              dark
              :min="1"
              hint="Random search iterations (default 20)."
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
              hint="Default 42."
            />
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="maxRows"
              type="number"
              label="max_rows"
              dense
              filled
              dark
              :min="100"
              hint="Cap training rows (default 10000)."
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="maxGridSize"
              type="number"
              label="max_grid_size"
              dense
              filled
              dark
              :min="1"
              hint="Max parameter combinations (default 48)."
            />
          </div>
          <div class="col-12 col-sm-4 flex items-center">
            <q-toggle
              v-model="showResultsChart"
              label="Show results chart"
              color="primary"
              dark
            />
          </div>
        </div>

        <q-expansion-item
          dense
          dark
          icon="grid_on"
          label="Parameter grid"
          header-class="hyper-tuning-expansion-header"
          default-opened
        >
          <div class="column q-gutter-sm q-pa-sm">
            <div
              v-for="key in paramGridKeys"
              :key="key"
              class="row q-col-gutter-sm items-center"
            >
              <div class="col-12 col-sm-3 text-caption text-grey-5">
                {{ key }}
              </div>
              <div class="col-12 col-sm-9">
                <q-input
                  v-model="paramGridText[key]"
                  dense
                  filled
                  dark
                  :hint="paramGridHint"
                />
              </div>
            </div>
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run hyperparameter tuning"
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
        class="hyper-tuning-pass-through q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="info"
            color="grey-5"
          />
        </template>
        <div class="text-body2">
          Connected — upstream data is available, but hyperparameter search has not run yet.
        </div>
      </q-banner>

      <template v-if="tuneConfig && hasRunResult">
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
                Tuning summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="tuneStatusColor">
                {{ tuneConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Method</q-item-label>
              <q-item-label>{{ tuneConfig.search_method }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Scoring</q-item-label>
              <q-item-label>{{ tuneConfig.scoring ?? tuningResults?.scoring }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Best CV score</q-item-label>
              <q-item-label>{{ formatScore(tuningResults?.best_score) }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="tuningResults">
            <q-item-section>
              <q-item-label caption>Candidates</q-item-label>
              <q-item-label>
                {{ tuningResults.n_candidates }} / grid {{ tuningResults.grid_size }}
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Rows used</q-item-label>
              <q-item-label>
                {{ tuningResults.rows_used }}
                <span
                  v-if="tuningResults.rows_capped_to"
                  class="text-caption text-grey-5"
                >
                  (capped to {{ tuningResults.rows_capped_to }})
                </span>
              </q-item-label>
            </q-item-section>
            <q-item-section v-if="modelUrl">
              <q-item-label caption>Best model</q-item-label>
              <q-item-label>
                <a
                  :href="modelUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="hyper-tuning-link"
                >
                  Download
                </a>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="bestParamsText">
            <q-item-section>
              <q-item-label caption>Best params</q-item-label>
              <q-item-label class="text-caption">{{ bestParamsText }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <section
        v-show="showResultsChart && (hasPlotlyFigure || running)"
        class="hyper-tuning-plot-section q-mb-md"
      >
        <div class="hyper-tuning-plot-heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Top candidates</span>
        </div>
        <div
          ref="plotHostRef"
          class="hyper-tuning-plot-host"
          :class="{ 'hyper-tuning-plot-host--loading': running }"
        />
      </section>

      <q-table
        v-if="candidateRows.length"
        title="Top hyperparameter candidates"
        :rows="candidateRows"
        :columns="candidateColumns"
        row-key="rank"
        dense
        flat
        bordered
        dark
        class="hyper-tuning-candidates-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      >
        <template #body-cell-mean_test_score="props">
          <q-td :props="props">
            {{ formatScore(props.row.mean_test_score) }}
          </q-td>
        </template>
        <template #body-cell-std_test_score="props">
          <q-td :props="props">
            {{ formatScore(props.row.std_test_score) }}
          </q-td>
        </template>
        <template #body-cell-params="props">
          <q-td :props="props">
            <span class="text-caption">{{ formatParams(props.row.params) }}</span>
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
          name="tune"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure search options and click <strong>Run hyperparameter tuning</strong>.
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

defineOptions({ name: 'HyperTuningNodePanel' });

const TASK_TYPE_OPTIONS = [
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const SEARCH_METHOD_OPTIONS = [
  { label: 'Randomized search', value: 'randomized' },
  { label: 'Grid search', value: 'grid' },
];

const CLASSIFICATION_SCORING = [
  { label: 'F1 (weighted)', value: 'f1_weighted' },
  { label: 'Accuracy', value: 'accuracy' },
  { label: 'ROC AUC', value: 'roc_auc' },
];

const REGRESSION_SCORING = [
  { label: 'R²', value: 'r2' },
  { label: 'Neg MAE', value: 'neg_mean_absolute_error' },
  { label: 'Neg MSE', value: 'neg_mean_squared_error' },
];

const DEFAULT_PARAM_GRID = {
  n_estimators: [50, 100],
  learning_rate: [0.05, 0.1],
  max_depth: [-1, 10],
  num_leaves: [31, 63],
  min_child_samples: [20, 40],
};

const CANDIDATE_COLUMNS = [
  {
    name: 'rank', label: 'Rank', field: 'rank', align: 'right', sortable: true,
  },
  {
    name: 'mean_test_score',
    label: 'Mean CV score',
    field: 'mean_test_score',
    align: 'right',
    sortable: true,
  },
  {
    name: 'std_test_score',
    label: 'Std',
    field: 'std_test_score',
    align: 'right',
    sortable: true,
  },
  {
    name: 'params', label: 'Params', field: 'params', align: 'left',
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
const searchMethod = ref('randomized');
const scoring = ref(null);
const nSplits = ref(3);
const nIter = ref(20);
const randomState = ref(42);
const maxRows = ref(10000);
const maxGridSize = ref(48);
const showResultsChart = ref(true);
const paramGridText = reactive({});
const running = ref(false);
const plotHostRef = ref(null);

const paramGridKeys = Object.keys(DEFAULT_PARAM_GRID);
const paramGridHint = 'Comma-separated values for each hyperparameter.';

let resizeObserver = null;
let resizeRafId = null;
let lastObservedSize = { w: 0, h: 0 };
let renderInProgress = false;
let plotlyModule = null;

function gridToText(grid) {
  const out = {};
  Object.entries(grid).forEach(([key, values]) => {
    out[key] = Array.isArray(values) ? values.join(', ') : String(values ?? '');
  });
  return out;
}

Object.assign(paramGridText, gridToText(DEFAULT_PARAM_GRID));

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

const tuneConfig = computed(
  () => outputResponseData.value?.tune_config
    ?? outputResponseData.value?.tuneConfig
    ?? null,
);

const tuningResults = computed(
  () => outputResponseData.value?.tuning_results
    ?? outputResponseData.value?.tuningResults
    ?? null,
);

const trainConfig = computed(
  () => outputResponseData.value?.train_config
    ?? outputResponseData.value?.trainConfig
    ?? null,
);

const hasRunResult = computed(
  () => tuneConfig.value?.status === 'complete' || tuningResults.value?.status === 'complete',
);

const isPassThrough = computed(
  () => tuneConfig.value?.status === 'not_executed',
);

const tuneStatusColor = computed(() => {
  const status = tuneConfig.value?.status;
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

const candidateRows = computed(
  () => tuningResults.value?.top_candidates ?? [],
);

function formatParams(params) {
  if (!params || typeof params !== 'object') return '—';
  return Object.entries(params)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
}

const bestParamsText = computed(() => {
  const params = tuningResults.value?.best_params ?? trainConfig.value?.hyperparameters;
  return params ? formatParams(params) : '';
});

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
const searchMethodOptions = SEARCH_METHOD_OPTIONS;
const candidateColumns = CANDIDATE_COLUMNS;

const scoringOptions = computed(() => {
  if (taskType.value === 'regression') return REGRESSION_SCORING;
  if (taskType.value === 'classification') return CLASSIFICATION_SCORING;
  return [...CLASSIFICATION_SCORING, ...REGRESSION_SCORING];
});

const scoringHint = computed(() => {
  if (taskType.value === 'classification') return 'Default: f1_weighted.';
  if (taskType.value === 'regression') return 'Default: r2.';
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
      best: tuningResults.value?.best_score,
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

function normalizeSearchMethod(raw) {
  const value = String(raw || 'randomized').trim().toLowerCase();
  if (['random', 'random_search', 'randomizedsearchcv'].includes(value)) return 'randomized';
  if (['grid', 'grid_search', 'gridsearchcv'].includes(value)) return 'grid';
  return value === 'grid' ? 'grid' : 'randomized';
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
  if (tt === 'classification') return 'f1_weighted';
  if (tt === 'regression') return 'r2';
  return null;
}

function parseParamValue(token) {
  const trimmed = String(token).trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  if (lower === 'none' || lower === 'null') return null;
  const n = Number(trimmed);
  return Number.isNaN(n) ? trimmed : n;
}

function parseParamGridText() {
  const grid = {};
  paramGridKeys.forEach((key) => {
    const values = normalizeStringList(paramGridText[key])
      .map(parseParamValue)
      .filter((v) => v != null && v !== '');
    if (values.length) grid[key] = values;
  });
  return Object.keys(grid).length ? grid : { ...DEFAULT_PARAM_GRID };
}

function applyParamGrid(raw) {
  const source = raw && typeof raw === 'object' ? raw : DEFAULT_PARAM_GRID;
  Object.assign(paramGridText, gridToText(source));
}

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

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    task_type: taskType.value,
    search_method: searchMethod.value,
    scoring: scoring.value,
    n_splits: nSplits.value,
    n_iter: nIter.value,
    random_state: randomState.value,
    max_rows: maxRows.value,
    max_grid_size: maxGridSize.value,
    show_results_chart: showResultsChart.value,
    param_grid: parseParamGridText(),
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  const target = targetColumn.value || parentMlTarget.value;
  if (target) payload.target_column = target;

  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];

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

  searchMethod.value = normalizeSearchMethod(
    fd.search_method ?? fd.searchMethod ?? fd.tuning_method ?? fd.tuningMethod,
  );

  const restoredScoring = pickFormString(fd, 'scoring', 'metric');
  scoring.value = restoredScoring || defaultScoringForTask(taskType.value);

  if (fd.n_splits != null || fd.nSplits != null) {
    const n = Number(fd.n_splits ?? fd.nSplits);
    nSplits.value = Number.isNaN(n) || n < 2 ? 3 : n;
  }

  if (fd.n_iter != null || fd.nIter != null) {
    const n = Number(fd.n_iter ?? fd.nIter);
    nIter.value = Number.isNaN(n) || n < 1 ? 20 : n;
  }

  if (fd.random_state != null || fd.randomState != null) {
    const n = Number(fd.random_state ?? fd.randomState);
    if (!Number.isNaN(n)) randomState.value = n;
  }

  if (fd.max_rows != null || fd.maxRows != null) {
    const n = Number(fd.max_rows ?? fd.maxRows);
    maxRows.value = Number.isNaN(n) || n < 100 ? 10000 : n;
  }

  if (fd.max_grid_size != null || fd.maxGridSize != null) {
    const n = Number(fd.max_grid_size ?? fd.maxGridSize);
    maxGridSize.value = Number.isNaN(n) || n < 1 ? 48 : n;
  }

  showResultsChart.value = normalizeBool(
    fd.show_results_chart ?? fd.showResultsChart,
    true,
  );

  applyParamGrid(
    fd.param_grid
    ?? fd.paramGrid
    ?? fd.hyperparameter_grid
    ?? fd.hyperparameterGrid
    ?? tuneConfig.value?.param_grid,
  );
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

watch(taskType, (tt, prev) => {
  if (!tt || tt === prev) return;
  const allowed = new Set(scoringOptions.value.map((o) => o.value));
  if (!scoring.value || !allowed.has(scoring.value)) {
    scoring.value = defaultScoringForTask(tt);
  }
});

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
      console.warn('[HyperTuning] resize skipped', err);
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
    console.error('[HyperTuning] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render tuning results chart' });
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
  if (key && showResultsChart.value) {
    renderPlot();
  } else {
    purgePlot();
  }
});

watch(plotHostRef, (el) => {
  if (el && hasPlotlyFigure.value && showResultsChart.value) {
    setupResizeObserver();
  }
});

onMounted(() => {
  if (hasPlotlyFigure.value && showResultsChart.value) {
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
    $q.notify({ type: 'warning', message: 'CV folds must be at least 2' });
    return;
  }

  if (searchMethod.value === 'randomized' && (!nIter.value || nIter.value < 1)) {
    $q.notify({ type: 'warning', message: 'n_iter must be at least 1' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    if (showResultsChart.value) {
      await renderPlot();
    }
    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Hyperparameter tuning completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No tuning results returned' });
    }
  } catch (err) {
    const message = err?.response?.data?.error
      ?? err?.response?.data?.detail
      ?? err?.response?.data?.message
      ?? err?.message;
    $q.notify({
      type: 'negative',
      message: message || 'Hyperparameter tuning failed',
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

.hyper-tuning-banner,
.hyper-tuning-pass-through {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.hyper-tuning-pass-through {
  background: rgba(148, 163, 184, 0.08);
  border-color: rgba(148, 163, 184, 0.2);
}

.hyper-tuning-banner :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.hyper-tuning-expansion-header {
  color: #e2e8f0;
}

.hyper-tuning-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.hyper-tuning-plot-heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.hyper-tuning-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.hyper-tuning-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.hyper-tuning-plot-host--loading {
  opacity: 0.65;
}

.hyper-tuning-candidates-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

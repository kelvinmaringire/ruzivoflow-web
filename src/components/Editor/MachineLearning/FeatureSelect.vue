<template>
  <div class="editor-node-panel feature-select-node-container">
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
        Connect this node to a tabular upstream node (Read CSV, Read Excel, Schema Editor, Filter,
        Cleaning, or similar) so column names are available for target and feature select.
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
        class="feature-select-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="tune"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Score candidate predictors with scikit-learn and output a modeling-ready parquet:
          passthrough columns, target, and selected features. Downstream ML nodes can read
          <code>response_data.ml_config</code>.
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
              hint="Required to run selection."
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
              hint="Auto detects classification vs regression from the target."
            >
              <template #prepend>
                <q-icon name="psychology" />
              </template>
            </q-select>
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="idColumn"
              :options="columnOptions"
              label="ID column (optional)"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Kept in output, not scored."
            >
              <template #prepend>
                <q-icon name="badge" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="excludeColumns"
              :options="excludeColumnOptions"
              label="Exclude columns (optional)"
              multiple
              use-chips
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Passthrough only — not used as features."
            >
              <template #prepend>
                <q-icon name="block" />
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
          hint="Leave empty to use all numeric columns except target and passthrough."
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
        </q-select>

        <q-select
          v-model="method"
          :options="methodOptions"
          label="Selection method"
          emit-value
          map-options
          dense
          filled
          dark
        >
          <template #prepend>
            <q-icon name="filter_alt" />
          </template>
        </q-select>

        <div
          v-if="method === 'select_k_best'"
          class="row q-col-gutter-sm"
        >
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="k"
              type="number"
              label="k (top features)"
              dense
              filled
              dark
              :min="1"
              hint="Default 10; capped at candidate count."
            />
          </div>
          <div class="col-12 col-sm-8">
            <q-select
              v-model="scoreFunc"
              :options="scoreFuncOptions"
              label="Score function"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Leave empty for default (f-test)."
            />
          </div>
        </div>

        <div
          v-else-if="method === 'select_percentile'"
          class="row q-col-gutter-sm"
        >
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="percentile"
              type="number"
              label="Percentile"
              dense
              filled
              dark
              :min="0"
              :max="100"
              step="1"
              hint="Keep top percentile by score (default 25)."
            />
          </div>
          <div class="col-12 col-sm-8">
            <q-select
              v-model="scoreFunc"
              :options="scoreFuncOptions"
              label="Score function"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Leave empty for default (f-test)."
            />
          </div>
        </div>

        <div
          v-else-if="method === 'variance_threshold'"
          class="row q-col-gutter-sm"
        >
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="varianceThreshold"
              type="number"
              label="Variance threshold"
              dense
              filled
              dark
              :min="0"
              step="0.01"
              hint="Unsupervised — drops low-variance features (default 0)."
            />
          </div>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run feature select"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <template v-if="mlConfig">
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
                Selection summary
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Target</q-item-label>
              <q-item-label>{{ mlConfig.target_column }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Task</q-item-label>
              <q-item-label>{{ mlConfig.task_type }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Method</q-item-label>
              <q-item-label>{{ mlConfig.method }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Selected</q-item-label>
              <q-item-label>
                {{ mlConfig.n_selected }} / {{ mlConfig.n_candidates }} candidates
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="mlConfig.selected_features?.length">
            <q-item-section>
              <q-item-label caption>Selected features</q-item-label>
              <q-item-label class="text-caption">
                {{ mlConfig.selected_features.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <q-table
        v-if="scoreRows.length"
        title="Feature scores"
        :rows="scoreRows"
        :columns="scoreColumns"
        row-key="feature"
        dense
        flat
        bordered
        dark
        class="feature-scores-table q-mb-md"
        :pagination="{ rowsPerPage: 15 }"
      >
        <template #body-cell-selected="props">
          <q-td :props="props">
            <q-icon
              :name="props.row.selected ? 'check_circle' : 'radio_button_unchecked'"
              :color="props.row.selected ? 'positive' : 'grey-6'"
              size="sm"
            />
          </q-td>
        </template>
        <template #body-cell-score="props">
          <q-td :props="props">
            {{ formatScore(props.row.score) }}
          </q-td>
        </template>
      </q-table>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="resultPreviewRef"
        :key="resultPreviewKey"
        title="Modeling-ready output"
        :response-data="outputResponseData"
        :loading="running"
      />

      <div
        v-if="outputStats"
        class="stats-container q-mt-sm"
      >
        <q-list
          dense
          bordered
          separator
          dark
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Output dataset
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ outputStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ outputStats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column names</q-item-label>
              <q-item-label class="text-caption">
                {{ outputStats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div
        v-if="hasRunResult && !hasResultTable && !running"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="table_view"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Feature select finished and the output parquet was saved, but no interactive
          table preview is in the response. Check the output stats above or connect a
          downstream node.
        </div>
      </div>

      <div
        v-if="!hasRunResult && !running"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="model_training"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Set a target column and run feature select to preview the output parquet here.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';

defineOptions({ name: 'FeatureSelectNodePanel' });

const TASK_TYPE_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const METHOD_OPTIONS = [
  { label: 'Select K best', value: 'select_k_best' },
  { label: 'Select percentile', value: 'select_percentile' },
  { label: 'Variance threshold', value: 'variance_threshold' },
];

const CLASSIFICATION_SCORES = [
  { label: 'F-test (classification)', value: 'f_classif' },
  { label: 'Mutual information (classification)', value: 'mutual_info_classif' },
];

const REGRESSION_SCORES = [
  { label: 'F-test (regression)', value: 'f_regression' },
  { label: 'Mutual information (regression)', value: 'mutual_info_regression' },
];

const SCORE_COLUMNS = [
  {
    name: 'rank', label: 'Rank', field: 'rank', align: 'right', sortable: true,
  },
  {
    name: 'feature', label: 'Feature', field: 'feature', align: 'left', sortable: true,
  },
  {
    name: 'score', label: 'Score', field: 'score', align: 'right', sortable: true,
  },
  {
    name: 'selected', label: 'Selected', field: 'selected', align: 'center',
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const targetColumn = ref(null);
const idColumn = ref(null);
const excludeColumns = ref([]);
const featureColumns = ref([]);
const method = ref('select_k_best');
const k = ref(10);
const percentile = ref(25);
const scoreFunc = ref(null);
const varianceThreshold = ref(0);
const taskType = ref('auto');
const running = ref(false);
const resultPreviewRef = ref(null);

function normalizeResponseData(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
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

const outputResponseData = computed(
  () => normalizeResponseData(nodeItem.value?.response_data),
);

const hasResultTable = computed(
  () => hasTablePreviewData(outputResponseData.value),
);

const outputStats = computed(() => outputResponseData.value?.stats ?? null);

const resultPreviewKey = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return 'no-response';
  return [
    rd.parquet_file_id,
    rd.stats?.rows,
    rd.stats?.columns,
    rd.ml_config?.n_selected,
  ].filter((v) => v != null).join('-') || 'response';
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

const excludeColumnOptions = computed(() => availableColumns.value
  .filter((col) => col !== targetColumn.value && col !== idColumn.value)
  .map((col) => ({ label: col, value: col })));

const featureColumnOptions = computed(() => availableColumns.value
  .filter((col) => {
    if (col === targetColumn.value) return false;
    if (col === idColumn.value) return false;
    if (excludeColumns.value.includes(col)) return false;
    return true;
  })
  .map((col) => ({ label: col, value: col })));

const taskTypeOptions = TASK_TYPE_OPTIONS;
const methodOptions = METHOD_OPTIONS;
const scoreColumns = SCORE_COLUMNS;

const scoreFuncOptions = computed(() => {
  if (taskType.value === 'classification') return CLASSIFICATION_SCORES;
  if (taskType.value === 'regression') return REGRESSION_SCORES;
  return [...CLASSIFICATION_SCORES, ...REGRESSION_SCORES];
});

const mlConfig = computed(() => outputResponseData.value?.ml_config ?? null);

const scoreRows = computed(
  () => outputResponseData.value?.feature_select?.scores
    ?? outputResponseData.value?.feature_selection?.scores
    ?? [],
);

const hasRunResult = computed(
  () => Boolean(mlConfig.value || scoreRows.value.length),
);

const canRun = computed(() => Boolean(targetColumn.value));

function normalizeMethod(raw) {
  const allowed = new Set(METHOD_OPTIONS.map((o) => o.value));
  return allowed.has(raw) ? raw : 'select_k_best';
}

function normalizeTaskType(raw) {
  const allowed = new Set(TASK_TYPE_OPTIONS.map((o) => o.value));
  return allowed.has(raw) ? raw : 'auto';
}

function normalizeStringList(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.map((c) => String(c)).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(',').map((c) => c.trim()).filter(Boolean);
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
    target_column: targetColumn.value,
    method: method.value,
    task_type: taskType.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (idColumn.value) payload.id_column = idColumn.value;
  if (excludeColumns.value.length) payload.exclude_columns = [...excludeColumns.value];
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];

  if (method.value === 'select_k_best') {
    payload.k = k.value;
    if (scoreFunc.value) payload.score_func = scoreFunc.value;
  } else if (method.value === 'select_percentile') {
    payload.percentile = percentile.value;
    if (scoreFunc.value) payload.score_func = scoreFunc.value;
  } else if (method.value === 'variance_threshold') {
    payload.variance_threshold = varianceThreshold.value;
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  const target = pickFormString(fd, 'target_column', 'targetColumn');
  if (target && availableColumns.value.includes(target)) {
    targetColumn.value = target;
  }

  const idCol = pickFormString(fd, 'id_column', 'idColumn');
  idColumn.value = idCol && availableColumns.value.includes(idCol) ? idCol : null;

  excludeColumns.value = normalizeStringList(
    fd.exclude_columns ?? fd.excludeColumns,
  ).filter((c) => availableColumns.value.includes(c));

  featureColumns.value = normalizeStringList(
    fd.feature_columns ?? fd.featureColumns,
  ).filter((c) => availableColumns.value.includes(c));

  method.value = normalizeMethod(fd.method);
  taskType.value = normalizeTaskType(fd.task_type ?? fd.taskType);

  if (fd.k != null) k.value = Number(fd.k) || 10;
  if (fd.percentile != null) percentile.value = Number(fd.percentile) || 25;
  if (fd.variance_threshold != null || fd.varianceThreshold != null) {
    varianceThreshold.value = Number(fd.variance_threshold ?? fd.varianceThreshold) || 0;
  }

  const sf = pickFormString(fd, 'score_func', 'scoreFunc');
  scoreFunc.value = sf || null;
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
  if (idColumn.value && !cols.includes(idColumn.value)) {
    idColumn.value = null;
  }
  excludeColumns.value = excludeColumns.value.filter((c) => cols.includes(c));
  featureColumns.value = featureColumns.value.filter((c) => cols.includes(c));
});

watch(taskType, (tt) => {
  if (!scoreFunc.value) return;
  const classif = new Set(CLASSIFICATION_SCORES.map((o) => o.value));
  const regr = new Set(REGRESSION_SCORES.map((o) => o.value));
  if (tt === 'classification' && regr.has(scoreFunc.value)) scoreFunc.value = null;
  if (tt === 'regression' && classif.has(scoreFunc.value)) scoreFunc.value = null;
});

watch(resultPreviewKey, async () => {
  if (!hasResultTable.value) return;
  await nextTick();
  await resultPreviewRef.value?.renderPlot?.();
});

async function handleRun() {
  if (!targetColumn.value) {
    $q.notify({ type: 'warning', message: 'Select a target column (y)' });
    return;
  }

  if (method.value === 'select_k_best' && (!k.value || k.value < 1)) {
    $q.notify({ type: 'warning', message: 'k must be at least 1' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    await resultPreviewRef.value?.renderPlot?.();
    $q.notify({ type: 'positive', message: 'Feature select completed' });
  } catch {
    $q.notify({ type: 'negative', message: 'Feature select failed' });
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

.feature-select-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.feature-scores-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

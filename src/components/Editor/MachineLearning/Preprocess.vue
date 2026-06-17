<template>
  <div class="editor-node-panel preprocess-node-container">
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
        Connect this node to a tabular upstream node (Feature Select, Split Data, Read CSV,
        Schema Editor, Filter, or similar) so column names are available for preprocessing.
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
        class="preprocess-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="transform"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Fit a scikit-learn <code>ColumnTransformer</code> pipeline on train data (impute, scale,
          encode), or apply a saved preprocessor in transform-only mode for test / predict paths.
          Outputs model-ready parquet plus a joblib artifact on the train branch.
        </div>
      </q-banner>

      <div class="column q-gutter-md q-mb-md">
        <q-select
          v-model="mode"
          :options="modeOptions"
          label="Mode"
          emit-value
          map-options
          dense
          filled
          dark
          hint="Fit on connected data, or apply a preprocessor fitted on the train branch."
        >
          <template #prepend>
            <q-icon name="settings" />
          </template>
        </q-select>

        <q-select
          v-if="mode === 'transform_only'"
          v-model="preprocessorFileId"
          :options="preprocessorOptions"
          label="Preprocessor artifact"
          emit-value
          map-options
          dense
          filled
          dark
          clearable
          :hint="preprocessorHint"
        >
          <template #prepend>
            <q-icon name="archive" />
          </template>
        </q-select>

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
              :disable="mode === 'transform_only'"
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
              :disable="mode === 'transform_only'"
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
              :disable="mode === 'transform_only'"
              hint="Passthrough — kept in output, not transformed."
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
              :disable="mode === 'transform_only'"
              hint="Dropped from features — not imputed or encoded."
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
          :disable="mode === 'transform_only'"
          hint="Leave empty to use upstream ml_config.selected_features or all non-target columns."
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
        </q-select>

        <q-expansion-item
          v-if="mode === 'fit'"
          dense
          dark
          icon="tune"
          label="Numeric & categorical transforms"
          header-class="preprocess-expansion-header"
          default-opened
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="numericImputeStrategy"
                  :options="numericImputeOptions"
                  label="Numeric imputation"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="numericScaler"
                  :options="numericScalerOptions"
                  label="Numeric scaler"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                />
              </div>
            </div>

            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="categoricalEncoder"
                  :options="categoricalEncoderOptions"
                  label="Categorical encoder"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="categoricalImputeFillValue"
                  label="Categorical missing value"
                  dense
                  filled
                  dark
                  hint="Constant fill before encoding (default: missing)."
                />
              </div>
            </div>

            <div class="row q-col-gutter-sm items-center">
              <div class="col-12 col-sm-4">
                <q-toggle
                  v-model="encodeTarget"
                  label="Encode classification target"
                  color="primary"
                  dark
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-toggle
                  v-model="dropConstant"
                  label="Drop constant features"
                  color="primary"
                  dark
                />
              </div>
              <div
                v-if="dropConstant"
                class="col-12 col-sm-4"
              >
                <q-input
                  v-model.number="varianceThreshold"
                  type="number"
                  label="Variance threshold"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.01"
                  hint="Features below this variance are removed."
                />
              </div>
            </div>
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            :label="runButtonLabel"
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
        class="preprocess-pass-through q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="info"
            color="grey-5"
          />
        </template>
        <div class="text-body2">
          Connected — upstream data is shown below, but the preprocessor has not been fitted yet.
          Run this node in <strong>fit</strong> mode on train data.
        </div>
      </q-banner>

      <q-banner
        v-if="mode === 'transform_only' && !hasPreprocessorSource && !hasRunResult"
        dense
        rounded
        class="preprocess-warning q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="warning"
            color="warning"
          />
        </template>
        <div class="text-body2">
          Transform-only mode needs a fitted preprocess node on the train branch, or an explicit
          preprocessor artifact above.
        </div>
      </q-banner>

      <template v-if="preprocessConfig && hasRunResult">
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
                Preprocess summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="preprocessStatusColor">
                {{ preprocessConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Mode</q-item-label>
              <q-item-label>{{ preprocessConfig.mode }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Target</q-item-label>
              <q-item-label>{{ preprocessConfig.target_column ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Task</q-item-label>
              <q-item-label>{{ preprocessConfig.task_type ?? '—' }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Output features</q-item-label>
              <q-item-label>{{ preprocessConfig.n_output_features ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ preprocessConfig.n_rows ?? outputStats?.rows ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Library</q-item-label>
              <q-item-label>
                {{ preprocessConfig.library ?? 'sklearn' }}
                <span
                  v-if="preprocessConfig.sklearn_version"
                  class="text-caption text-grey-5"
                >
                  v{{ preprocessConfig.sklearn_version }}
                </span>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="preprocessConfig.numeric_columns?.length">
            <q-item-section>
              <q-item-label caption>Numeric columns</q-item-label>
              <q-item-label class="text-caption">
                {{ preprocessConfig.numeric_columns.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="preprocessConfig.categorical_columns?.length">
            <q-item-section>
              <q-item-label caption>Categorical columns</q-item-label>
              <q-item-label class="text-caption">
                {{ preprocessConfig.categorical_columns.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="mode === 'fit' && preprocessConfig.numeric_scaler">
            <q-item-section>
              <q-item-label caption>Numeric pipeline</q-item-label>
              <q-item-label>
                impute_{{ preprocessConfig.numeric_impute_strategy }} +
                {{ preprocessConfig.numeric_scaler }}
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Categorical pipeline</q-item-label>
              <q-item-label>
                impute_constant + {{ preprocessConfig.categorical_encoder }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <q-table
        v-if="columnMappingRows.length"
        title="Column mapping"
        :rows="columnMappingRows"
        :columns="mappingColumns"
        row-key="source_column"
        dense
        flat
        bordered
        dark
        class="column-mapping-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      >
        <template #body-cell-encoded_columns="props">
          <q-td :props="props">
            <span class="text-caption">{{ props.row.encoded_columns.join(', ') }}</span>
          </q-td>
        </template>
      </q-table>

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
                ML config (downstream)
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Selected features</q-item-label>
              <q-item-label>
                {{ mlConfig.n_selected }} / {{ mlConfig.n_candidates }} candidates
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="mlConfig.selected_features?.length">
            <q-item-section>
              <q-item-label caption>Feature names</q-item-label>
              <q-item-label class="text-caption">
                {{ mlConfig.selected_features.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="resultPreviewRef"
        :key="resultPreviewKey"
        title="Preprocessed output"
        :response-data="outputResponseData"
        :loading="running"
      />

      <div
        v-if="outputStats || preprocessorUrl"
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
                Output artifacts
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats">
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ outputStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ outputStats.columns }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="parquetUrl">
              <q-item-label caption>Parquet</q-item-label>
              <q-item-label>
                <a
                  :href="parquetUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="preprocess-link"
                >
                  Download
                </a>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="preprocessorUrl">
            <q-item-section>
              <q-item-label caption>Preprocessor (joblib)</q-item-label>
              <q-item-label>
                <a
                  :href="preprocessorUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="preprocess-link"
                >
                  Download
                </a>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats?.column_names?.length">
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
          Preprocessing finished and the output parquet was saved, but no interactive table
          preview is in the response. Check the stats above or connect a downstream node.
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
          Configure preprocessing options and run to preview the model-ready output here.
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

defineOptions({ name: 'PreprocessNodePanel' });

const MODE_OPTIONS = [
  { label: 'Fit (train branch)', value: 'fit' },
  { label: 'Transform only (test / predict)', value: 'transform_only' },
];

const TASK_TYPE_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const NUMERIC_IMPUTE_OPTIONS = [
  { label: 'Median', value: 'median' },
  { label: 'Mean', value: 'mean' },
];

const NUMERIC_SCALER_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Standard', value: 'standard' },
  { label: 'Robust', value: 'robust' },
  { label: 'MinMax', value: 'minmax' },
];

const CATEGORICAL_ENCODER_OPTIONS = [
  { label: 'One-hot', value: 'onehot' },
  { label: 'Ordinal', value: 'ordinal' },
];

const MAPPING_COLUMNS = [
  {
    name: 'source_column',
    label: 'Source',
    field: 'source_column',
    align: 'left',
    sortable: true,
  },
  {
    name: 'transform',
    label: 'Transform',
    field: 'transform',
    align: 'left',
    sortable: true,
  },
  {
    name: 'encoded_columns',
    label: 'Output columns',
    field: 'encoded_columns',
    align: 'left',
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const mode = ref('fit');
const preprocessorFileId = ref(null);
const targetColumn = ref(null);
const idColumn = ref(null);
const excludeColumns = ref([]);
const featureColumns = ref([]);
const taskType = ref('auto');
const numericImputeStrategy = ref('median');
const numericScaler = ref('none');
const categoricalEncoder = ref('onehot');
const categoricalImputeFillValue = ref('missing');
const encodeTarget = ref(true);
const dropConstant = ref(true);
const varianceThreshold = ref(0);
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

const parentMlTarget = computed(() => {
  const parentRd = sourceNodeItem.value?.response_data;
  const ml = parentRd?.ml_config ?? parentRd?.mlConfig ?? {};
  return ml.target_column ?? ml.targetColumn ?? null;
});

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

const preprocessConfig = computed(
  () => outputResponseData.value?.preprocess_config
    ?? outputResponseData.value?.preprocessConfig
    ?? null,
);

const columnMappingRows = computed(
  () => outputResponseData.value?.column_mapping
    ?? outputResponseData.value?.columnMapping
    ?? [],
);

const mlConfig = computed(() => outputResponseData.value?.ml_config ?? null);

const hasRunResult = computed(
  () => preprocessConfig.value?.status === 'complete',
);

const isPassThrough = computed(
  () => preprocessConfig.value?.status === 'not_executed',
);

const preprocessStatusColor = computed(() => {
  const status = preprocessConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const parquetUrl = computed(
  () => outputResponseData.value?.parquet_file_url ?? null,
);

const preprocessorUrl = computed(
  () => outputResponseData.value?.preprocessor_file_url ?? null,
);

const resultPreviewKey = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return 'no-response';
  return [
    rd.parquet_file_id,
    rd.preprocessor_file_id,
    rd.stats?.rows,
    rd.stats?.columns,
    preprocessConfig.value?.status,
    preprocessConfig.value?.n_output_features,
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

const workflowPreprocessors = computed(() => {
  const workflowId = nodeItem.value?.workflow;
  if (!workflowId) return [];

  const seen = new Set();
  const items = [];

  editorStore.node_items.forEach((n) => {
    if (n.workflow !== workflowId || n.id === nodeItem.value?.id) return;
    const rd = normalizeResponseData(n.response_data);
    const id = rd?.preprocessor_file_id ?? rd?.preprocessorFileId;
    if (id == null || seen.has(id)) return;
    seen.add(id);
    items.push({
      label: `${n.html_id} (#${id})`,
      value: Number(id),
      nodeHtmlId: n.html_id,
      title: rd?.preprocessor_file_title ?? rd?.preprocessorFileTitle,
    });
  });

  return items;
});

const preprocessorOptions = computed(() => workflowPreprocessors.value);

const hasPreprocessorSource = computed(
  () => Boolean(preprocessorFileId.value) || workflowPreprocessors.value.length > 0,
);

const modeOptions = MODE_OPTIONS;
const taskTypeOptions = TASK_TYPE_OPTIONS;
const numericImputeOptions = NUMERIC_IMPUTE_OPTIONS;
const numericScalerOptions = NUMERIC_SCALER_OPTIONS;
const categoricalEncoderOptions = CATEGORICAL_ENCODER_OPTIONS;
const mappingColumns = MAPPING_COLUMNS;

const runButtonLabel = computed(
  () => (mode.value === 'transform_only' ? 'Run transform' : 'Run preprocess'),
);

const targetColumnHint = computed(() => {
  if (mode.value === 'transform_only') {
    return 'Taken from the fitted preprocessor artifact.';
  }
  if (parentMlTarget.value) {
    return `Leave empty to inherit "${parentMlTarget.value}" from upstream ml_config.`;
  }
  return 'Required to fit the preprocessor.';
});

const preprocessorHint = computed(() => {
  if (preprocessorFileId.value) return 'Explicit preprocessor for transform-only mode.';
  if (workflowPreprocessors.value.length) {
    return 'Leave empty to use the nearest upstream fitted preprocess node.';
  }
  return 'Fit a preprocess node on the train branch first.';
});

const canRun = computed(() => {
  if (!hasUpstreamData.value) return false;
  if (mode.value === 'fit') return Boolean(targetColumn.value || parentMlTarget.value);
  return hasPreprocessorSource.value;
});

function normalizeMode(raw) {
  const value = String(raw || 'fit').trim().toLowerCase();
  if (['transform', 'transform-only', 'transformonly'].includes(value)) return 'transform_only';
  return value === 'transform_only' ? 'transform_only' : 'fit';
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

function normalizeBool(raw, defaultValue) {
  if (raw == null) return defaultValue;
  if (raw === true || raw === false) return raw;
  if (typeof raw === 'number') return raw === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
}

function pickAllowed(raw, allowed, fallback) {
  const value = String(raw ?? fallback).trim().toLowerCase();
  return allowed.has(value) ? value : fallback;
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    mode: mode.value,
    task_type: taskType.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (targetColumn.value) payload.target_column = targetColumn.value;
  if (idColumn.value) payload.id_column = idColumn.value;
  if (excludeColumns.value.length) payload.exclude_columns = [...excludeColumns.value];
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];

  if (mode.value === 'transform_only' && preprocessorFileId.value != null) {
    payload.preprocessor_file_id = preprocessorFileId.value;
  }

  if (mode.value === 'fit') {
    payload.numeric_impute_strategy = numericImputeStrategy.value;
    payload.numeric_scaler = numericScaler.value;
    payload.categorical_encoder = categoricalEncoder.value;
    payload.categorical_impute_fill_value = categoricalImputeFillValue.value;
    payload.encode_target = encodeTarget.value;
    payload.drop_constant = dropConstant.value;
    payload.variance_threshold = varianceThreshold.value;
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  mode.value = normalizeMode(fd.mode);

  const pid = fd.preprocessor_file_id ?? fd.preprocessorFileId;
  preprocessorFileId.value = pid != null && pid !== '' ? Number(pid) : null;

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

  taskType.value = normalizeTaskType(fd.task_type ?? fd.taskType);

  numericImputeStrategy.value = pickAllowed(
    fd.numeric_impute_strategy ?? fd.numericImputeStrategy,
    new Set(['median', 'mean']),
    'median',
  );
  numericScaler.value = pickAllowed(
    fd.numeric_scaler ?? fd.numericScaler,
    new Set(['none', 'standard', 'robust', 'minmax']),
    'none',
  );
  categoricalEncoder.value = pickAllowed(
    fd.categorical_encoder ?? fd.categoricalEncoder,
    new Set(['onehot', 'ordinal']),
    'onehot',
  );

  const catFill = pickFormString(
    fd,
    'categorical_impute_fill_value',
    'categoricalImputeFillValue',
  );
  if (catFill) categoricalImputeFillValue.value = catFill;

  encodeTarget.value = normalizeBool(
    fd.encode_target ?? fd.encodeTarget,
    true,
  );
  dropConstant.value = normalizeBool(
    fd.drop_constant ?? fd.dropConstant,
    true,
  );

  if (fd.variance_threshold != null || fd.varianceThreshold != null) {
    const n = Number(fd.variance_threshold ?? fd.varianceThreshold);
    varianceThreshold.value = Number.isNaN(n) ? 0 : n;
  }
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

watch(parentMlTarget, (target) => {
  if (!targetColumn.value && target && availableColumns.value.includes(target)) {
    targetColumn.value = target;
  }
}, { immediate: true });

watch(resultPreviewKey, async () => {
  if (!hasResultTable.value) return;
  await nextTick();
  await resultPreviewRef.value?.renderPlot?.();
});

async function handleRun() {
  if (mode.value === 'fit' && !targetColumn.value && !parentMlTarget.value) {
    $q.notify({ type: 'warning', message: 'Select a target column (y)' });
    return;
  }

  if (mode.value === 'transform_only' && !hasPreprocessorSource.value) {
    $q.notify({
      type: 'warning',
      message: 'Transform-only mode needs a preprocessor from a fitted train preprocess node',
    });
    return;
  }

  if (mode.value === 'fit' && dropConstant.value) {
    const threshold = Number(varianceThreshold.value);
    if (Number.isNaN(threshold) || threshold < 0) {
      $q.notify({ type: 'warning', message: 'Variance threshold must be a non-negative number' });
      return;
    }
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    await resultPreviewRef.value?.renderPlot?.();
    $q.notify({
      type: 'positive',
      message: mode.value === 'transform_only'
        ? 'Transform completed'
        : 'Preprocessing completed',
    });
  } catch {
    $q.notify({
      type: 'negative',
      message: mode.value === 'transform_only'
        ? 'Transform failed'
        : 'Preprocessing failed',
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

.preprocess-banner,
.preprocess-pass-through,
.preprocess-warning {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.preprocess-pass-through {
  background: rgba(148, 163, 184, 0.08);
  border-color: rgba(148, 163, 184, 0.2);
}

.preprocess-warning {
  background: rgba(251, 191, 36, 0.08);
  border-color: rgba(251, 191, 36, 0.25);
}

.preprocess-banner :deep(code),
.preprocess-pass-through :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.preprocess-expansion-header {
  color: #e2e8f0;
}

.column-mapping-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

.preprocess-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>

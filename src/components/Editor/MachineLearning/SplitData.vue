<template>
  <div class="editor-node-panel split-data-node-container">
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
        Connect this node to tabular data from an earlier step (Read CSV, Schema Editor, Filter,
        Cleaning, or similar) so rows are available for train/test split.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Input dataset"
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
          name="call_split"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Divide your dataset into training and test portions. The training split is passed
          downstream; the test split is saved separately for evaluation. Use
          <strong>Balanced split</strong> when your outcome has categories (e.g. yes/no churn)
          so both sets keep similar class proportions.
        </p>
      </div>

      <div class="editor-node-intro editor-node-intro--info q-mb-md">
        <q-icon
          name="help_outline"
          color="blue-3"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          <strong>Balanced split</strong> keeps similar shares of each category in the train and
          test sets — helpful when predicting labels like churn, fraud, or product type.
          Turn it off for a plain random split.
        </p>
      </div>

      <div class="column q-gutter-md q-mb-md">
        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="testSize"
              type="number"
              label="Test size"
              dense
              filled
              dark
              :min="0"
              step="0.05"
              hint="Fraction 0–1, percent (e.g. 25), or integer sample count."
            >
              <template #prepend>
                <q-icon name="pie_chart" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="trainSize"
              type="number"
              label="Train size (optional)"
              dense
              filled
              dark
              clearable
              :min="0"
              step="0.05"
              hint="Fraction 0–1 or percent; overrides test size when set."
            >
              <template #prepend>
                <q-icon name="school" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="randomState"
              type="number"
              label="Random state"
              dense
              filled
              dark
              hint="Default 42 for reproducible splits."
            >
              <template #prepend>
                <q-icon name="casino" />
              </template>
            </q-input>
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="shuffle"
              label="Shuffle rows"
              color="primary"
              dark
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-select
              v-model="stratifyMode"
              :options="BALANCED_SPLIT_OPTIONS"
              label="Balanced split"
              emit-value
              map-options
              dense
              filled
              dark
              :hint="BALANCED_SPLIT_HINT"
            >
              <template #prepend>
                <q-icon name="layers" />
              </template>
            </q-select>
          </div>
          <div
            v-if="stratifyMode !== 'none'"
            class="col-12 col-sm-4"
          >
            <q-select
              v-model="taskType"
              :options="TASK_TYPE_OPTIONS"
              label="Outcome type"
              emit-value
              map-options
              dense
              filled
              dark
              :hint="OUTCOME_TYPE_HINT"
            >
              <template #prepend>
                <q-icon name="psychology" />
              </template>
            </q-select>
          </div>
        </div>

        <q-select
          v-if="stratifyMode === 'auto' || stratifyMode === 'column'"
          v-model="stratifyColumn"
          :options="columnOptions"
          :label="balanceColumnLabel"
          emit-value
          map-options
          dense
          filled
          dark
          :clearable="stratifyMode === 'auto'"
          :hint="balanceColumnHint"
        >
          <template #prepend>
            <q-icon name="flag" />
          </template>
        </q-select>

        <div
          v-if="stratifyMode === 'column' && !shuffle"
          class="editor-node-intro editor-node-intro--warning"
        >
          <q-icon
            name="warning"
            color="orange-3"
            class="editor-node-intro__icon"
          />
          <p class="text-body2 editor-node-intro__text q-mb-none">
            Balancing by column requires row shuffling. Turn on
            <strong>Shuffle rows</strong> above.
          </p>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply split"
            icon="play_circle"
            dense
            unelevated
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <template v-if="hasRunResult">
        <q-list
          :key="splitSummaryKey"
          dense
          bordered
          separator
          dark
          class="rounded-borders q-mb-md"
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Split summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge color="positive">
                {{ splitConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Train rows</q-item-label>
              <q-item-label>
                {{ splitConfig.train_rows }}
                <span
                  v-if="splitConfig.train_fraction != null"
                  class="text-caption text-grey-5"
                >
                  ({{ formatFraction(splitConfig.train_fraction) }})
                </span>
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Test rows</q-item-label>
              <q-item-label>
                {{ splitConfig.test_rows }}
                <span
                  v-if="splitConfig.test_fraction != null"
                  class="text-caption text-grey-5"
                >
                  ({{ formatFraction(splitConfig.test_fraction) }})
                </span>
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Total</q-item-label>
              <q-item-label>{{ splitConfig.total_rows }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Test size param</q-item-label>
              <q-item-label>{{ splitConfig.test_size ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Train size param</q-item-label>
              <q-item-label>{{ splitConfig.train_size ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Random state</q-item-label>
              <q-item-label>{{ splitConfig.random_state }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Shuffle</q-item-label>
              <q-item-label>{{ splitConfig.shuffle ? 'Yes' : 'No' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Balanced split</q-item-label>
              <q-item-label>{{ formatBalancedSplitMode(splitConfig.stratify_mode) }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Class balance applied</q-item-label>
              <q-item-label>{{ splitConfig.stratify_enabled ? 'Yes' : 'No' }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="splitConfig.stratify_column || splitConfig.task_type">
            <q-item-section v-if="splitConfig.stratify_column">
              <q-item-label caption>Balance column</q-item-label>
              <q-item-label>{{ splitConfig.stratify_column }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="splitConfig.task_type">
              <q-item-label caption>Outcome type</q-item-label>
              <q-item-label>{{ formatTaskTypeLabel(splitConfig.task_type) }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <div
          v-if="splitConfig.stratify_warning"
          class="editor-node-intro editor-node-intro--info q-mb-md"
        >
          <q-icon
            name="info"
            color="blue-3"
            class="editor-node-intro__icon"
          />
          <p class="text-body2 editor-node-intro__text q-mb-none">
            {{ splitConfig.stratify_warning }}
          </p>
        </div>
      </template>

      <div
        v-if="resultPlaceholderMessage"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="call_split"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          {{ resultPlaceholderMessage }}
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage, normalizeBool } from 'src/utils/editorNodeUtils';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'SplitDataNodePanel' });

const BALANCED_SPLIT_HINT = (
  'When on, keeps similar category shares in train and test — best for classification targets.'
);
const OUTCOME_TYPE_HINT = (
  'Classification can use class balancing; continuous regression targets usually skip it.'
);

const BALANCED_SPLIT_OPTIONS = [
  {
    label: 'Try to keep class balance (auto)',
    value: 'auto',
  },
  {
    label: 'Off (random split only)',
    value: 'none',
  },
  {
    label: 'Balance using a column (column)',
    value: 'column',
  },
];

const BALANCED_SPLIT_LABELS = Object.fromEntries(
  BALANCED_SPLIT_OPTIONS.map((o) => [o.value, o.label]),
);

const TASK_TYPE_OPTIONS = [
  { label: 'Detect automatically (infer from data)', value: 'auto' },
  { label: 'Categories (Classification)', value: 'classification' },
  { label: 'Continuous numbers (Regression)', value: 'regression' },
];

const TASK_TYPE_LABELS = Object.fromEntries(
  TASK_TYPE_OPTIONS.map((o) => [o.value, o.label]),
);

const ALLOWED_STRATIFY_MODES = new Set(BALANCED_SPLIT_OPTIONS.map((o) => o.value));
const ALLOWED_TASK_TYPES = new Set(TASK_TYPE_OPTIONS.map((o) => o.value));

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const testSize = ref(0.25);
const trainSize = ref(null);
const randomState = ref(42);
const shuffle = ref(true);
const stratifyMode = ref('auto');
const taskType = ref('auto');
const stratifyColumn = ref(null);
const running = ref(false);
const summaryRevision = ref(0);

function pickResponseField(raw, snakeKey, camelKey) {
  if (!raw || typeof raw !== 'object') return undefined;
  const snakeVal = raw[snakeKey];
  if (snakeVal !== undefined && snakeVal !== null) return snakeVal;
  return raw[camelKey];
}

function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
}

function buildSplitConfigDisplay(responseData, formData) {
  const raw = responseData?.split_config ?? responseData?.splitConfig;
  if (!raw || typeof raw !== 'object') return null;

  const cfg = {
    status: pickResponseField(raw, 'status', 'status'),
    train_rows: pickResponseField(raw, 'train_rows', 'trainRows'),
    test_rows: pickResponseField(raw, 'test_rows', 'testRows'),
    total_rows: pickResponseField(raw, 'total_rows', 'totalRows'),
    train_fraction: pickResponseField(raw, 'train_fraction', 'trainFraction'),
    test_fraction: pickResponseField(raw, 'test_fraction', 'testFraction'),
    test_size: pickResponseField(raw, 'test_size', 'testSize'),
    train_size: pickResponseField(raw, 'train_size', 'trainSize'),
    random_state: pickResponseField(raw, 'random_state', 'randomState'),
    shuffle: pickResponseField(raw, 'shuffle', 'shuffle'),
    stratify_mode: pickResponseField(raw, 'stratify_mode', 'stratifyMode'),
    stratify_enabled: pickResponseField(raw, 'stratify_enabled', 'stratifyEnabled'),
    stratify_column: pickResponseField(raw, 'stratify_column', 'stratifyColumn'),
    stratify_warning: pickResponseField(raw, 'stratify_warning', 'stratifyWarning'),
    task_type: pickResponseField(raw, 'task_type', 'taskType'),
  };

  if (cfg.status === 'complete' && formData && typeof formData === 'object') {
    if (formData.shuffle != null) {
      cfg.shuffle = formData.shuffle;
    }
    const formStratifyMode = formData.stratify_mode ?? formData.stratifyMode;
    if (formStratifyMode != null) {
      cfg.stratify_mode = formStratifyMode;
    }
    const formTaskType = formData.task_type ?? formData.taskType;
    if (formTaskType != null) {
      cfg.task_type = formTaskType;
    }
    const formStratifyCol = pickFormString(
      formData,
      'stratify_column',
      'stratifyColumn',
      'target_column',
      'targetColumn',
    );
    if (formStratifyCol) {
      cfg.stratify_column = formStratifyCol;
    }
  }

  cfg.shuffle = normalizeBool(cfg.shuffle, true);
  cfg.stratify_enabled = normalizeBool(cfg.stratify_enabled, false);

  return cfg;
}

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

const sourceNodeItem = computed(() => {
  const node = nodeItem.value;
  if (!node) return null;
  const connection = editorStore.connections.find(
    (c) => c.workflow === node.workflow && c.targetId === node.html_id,
  );
  if (!connection?.sourceId) return null;
  return editorStore.node_items.find((n) => n.html_id === connection.sourceId);
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamData = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  if (!rd) return false;
  if (rd.parquet_file_id != null) return true;
  return availableColumns.value.length > 0;
});

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const outputResponseData = computed(
  () => normalizeResponseData(nodeItem.value?.response_data),
);

const splitConfig = computed(() => buildSplitConfigDisplay(
  outputResponseData.value,
  nodeItem.value?.formData,
));

const splitSummaryKey = computed(() => {
  const cfg = splitConfig.value;
  if (!cfg) return `none-${summaryRevision.value}`;
  return [
    summaryRevision.value,
    cfg.status,
    cfg.train_rows,
    cfg.test_rows,
    cfg.test_size,
    cfg.shuffle,
    cfg.stratify_mode,
    cfg.stratify_enabled,
    cfg.stratify_column,
    cfg.task_type,
    cfg.stratify_warning,
  ].join('|');
});

const hasRunResult = computed(
  () => splitConfig.value?.status === 'complete',
);

const resultPlaceholderMessage = computed(() => {
  if (running.value || hasRunResult.value) return '';
  return outputResponseData.value?.message
    ?? 'Configure split options and click Apply split to create train and test sets.';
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

const balanceColumnLabel = computed(() => (
  stratifyMode.value === 'column'
    ? 'Column to balance on'
    : 'Column to balance on (optional)'
));

const balanceColumnHint = computed(() => {
  if (stratifyMode.value === 'column') {
    return 'Pick the category column (e.g. churned). Each category needs at least two rows.';
  }
  if (stratifyColumn.value) {
    return 'This column will be used to keep class proportions similar in train and test.';
  }
  return 'Leave empty to auto-detect a suitable category column from earlier steps, if available.';
});

function formatBalancedSplitMode(mode) {
  if (mode == null || String(mode).trim() === '') return '—';
  const key = String(mode).trim().toLowerCase();
  return BALANCED_SPLIT_LABELS[key] ?? mode;
}

function formatTaskTypeLabel(value) {
  if (value == null || String(value).trim() === '') return '—';
  const key = String(value).trim().toLowerCase();
  return TASK_TYPE_LABELS[key] ?? value;
}

function normalizeStratifyMode(raw) {
  const mode = raw != null ? String(raw).trim().toLowerCase() : '';
  return ALLOWED_STRATIFY_MODES.has(mode) ? mode : 'auto';
}

function normalizeTaskType(raw) {
  const value = raw != null ? String(raw).trim().toLowerCase() : 'auto';
  return ALLOWED_TASK_TYPES.has(value) ? value : 'auto';
}

function formatFraction(value) {
  if (value == null || Number.isNaN(value)) return '—';
  return `${(Number(value) * 100).toFixed(1)}%`;
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    test_size: testSize.value,
    random_state: randomState.value,
    shuffle: shuffle.value,
    stratify_mode: stratifyMode.value,
    task_type: taskType.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (trainSize.value != null && !Number.isNaN(trainSize.value)) {
    payload.train_size = trainSize.value;
  }

  if (stratifyColumn.value) {
    payload.stratify_column = stratifyColumn.value;
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  if (fd.test_size != null || fd.testSize != null) {
    const raw = fd.test_size ?? fd.testSize;
    const n = Number(raw);
    if (!Number.isNaN(n)) testSize.value = n;
  }

  const ts = fd.train_size ?? fd.trainSize;
  if (ts != null && ts !== '') {
    const n = Number(ts);
    trainSize.value = Number.isNaN(n) ? null : n;
  } else {
    trainSize.value = null;
  }

  if (fd.random_state != null || fd.randomState != null) {
    const n = Number(fd.random_state ?? fd.randomState);
    if (!Number.isNaN(n)) randomState.value = n;
  }

  shuffle.value = normalizeBool(fd.shuffle, true);
  stratifyMode.value = normalizeStratifyMode(fd.stratify_mode ?? fd.stratifyMode);
  taskType.value = normalizeTaskType(fd.task_type ?? fd.taskType);

  const stratCol = pickFormString(
    fd,
    'stratify_column',
    'stratifyColumn',
    'target_column',
    'targetColumn',
  );
  if (stratCol && availableColumns.value.includes(stratCol)) {
    stratifyColumn.value = stratCol;
  } else if (!stratCol) {
    stratifyColumn.value = null;
  }
}

watch(
  () => ({
    fd: nodeItem.value?.formData,
    cols: availableColumns.value,
    upstreamReady: hasUpstreamData.value,
  }),
  ({ fd, cols, upstreamReady }) => {
    if (!upstreamReady) return;
    restoreFromFormData(fd);
    if (stratifyColumn.value && !cols.includes(stratifyColumn.value)) {
      stratifyColumn.value = null;
    }
  },
  { immediate: true, deep: true },
);

async function handleRun() {
  if (testSize.value == null || Number.isNaN(testSize.value)) {
    $q.notify({ type: 'warning', message: 'Enter a valid test size' });
    return;
  }

  if (stratifyMode.value === 'column' && !shuffle.value) {
    $q.notify({
      type: 'warning',
      message: 'Balancing by column requires Shuffle rows to be enabled',
    });
    return;
  }

  if (stratifyMode.value === 'column' && !stratifyColumn.value) {
    $q.notify({ type: 'warning', message: 'Select the column to balance on' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    summaryRevision.value += 1;
    $q.notify({ type: 'positive', message: 'Train/test split completed' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Split failed',
    });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  testSize.value = 0.25;
  trainSize.value = null;
  randomState.value = 42;
  shuffle.value = true;
  stratifyMode.value = 'auto';
  taskType.value = 'auto';
  stratifyColumn.value = null;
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
</style>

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
        Connect this node to an upstream modeling dataset (Feature Select, Preprocess,
        Schema Editor, Filter, or similar) so rows are available for train/test split.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Upstream dataset"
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
        class="split-data-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="call_split"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Split rows with scikit-learn <code>train_test_split</code>. Train parquet is the
          primary downstream output; test set is saved separately as
          <code>{html_id}_test.parquet</code>.
        </div>
      </q-banner>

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
              hint="Fraction 0–1 (default 0.25) or integer sample count."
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
              :max="1"
              step="0.05"
              hint="Fraction 0–1; overrides test size when set."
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

        <div class="row q-col-gutter-sm items-center">
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="shuffle"
              label="Shuffle rows"
              color="primary"
              dark
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="stratify"
              label="Stratified split"
              color="primary"
              dark
              :disable="!shuffle"
            />
          </div>
        </div>

        <q-select
          v-if="stratify"
          v-model="stratifyColumn"
          :options="columnOptions"
          label="Stratify column"
          emit-value
          map-options
          dense
          filled
          dark
          clearable
          :hint="stratifyColumnHint"
        >
          <template #prepend>
            <q-icon name="layers" />
          </template>
        </q-select>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run split"
            icon="play_circle"
            dense
            unelevated
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <q-banner
        v-if="isPassThrough"
        dense
        rounded
        class="split-data-pass-through q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="info"
            color="grey-5"
          />
        </template>
        <div class="text-body2">
          Connected — upstream data is shown below, but train/test split has not run yet.
        </div>
      </q-banner>

      <template v-if="splitConfig && hasRunResult">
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
                Split summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="splitStatusColor">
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
              <q-item-label caption>Stratify</q-item-label>
              <q-item-label>{{ splitConfig.stratify ? 'Yes' : 'No' }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="splitConfig.stratify_column">
              <q-item-label caption>Stratify column</q-item-label>
              <q-item-label>{{ splitConfig.stratify_column }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="resultPreviewRef"
        :key="resultPreviewKey"
        title="Train set preview"
        :response-data="outputResponseData"
        :loading="running"
      />

      <div
        v-if="outputStats || testStats"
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
                Output datasets
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats">
            <q-item-section>
              <q-item-label caption>Train rows</q-item-label>
              <q-item-label>{{ outputStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Train columns</q-item-label>
              <q-item-label>{{ outputStats.columns }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="trainParquetUrl">
              <q-item-label caption>Train parquet</q-item-label>
              <q-item-label>
                <a
                  :href="trainParquetUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="split-data-link"
                >
                  Download
                </a>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="testStats">
            <q-item-section>
              <q-item-label caption>Test rows</q-item-label>
              <q-item-label>{{ testStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Test columns</q-item-label>
              <q-item-label>{{ testStats.columns }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="testParquetUrl">
              <q-item-label caption>Test parquet</q-item-label>
              <q-item-label>
                <a
                  :href="testParquetUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="split-data-link"
                >
                  Download
                </a>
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
          Split completed and parquet files were saved, but no train table preview is in the
          response. Check the stats above or connect a downstream node.
        </div>
      </div>

      <div
        v-if="!hasRunResult && !running"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="call_split"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure split options and click <strong>Run split</strong> to create train and test
          sets.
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
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'SplitDataNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const testSize = ref(0.25);
const trainSize = ref(null);
const randomState = ref(42);
const shuffle = ref(true);
const stratify = ref(false);
const stratifyColumn = ref(null);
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
const testStats = computed(() => outputResponseData.value?.test_stats ?? null);

const splitConfig = computed(
  () => outputResponseData.value?.split_config
    ?? outputResponseData.value?.splitConfig
    ?? null,
);

const hasRunResult = computed(
  () => splitConfig.value?.status === 'complete',
);

const isPassThrough = computed(
  () => splitConfig.value?.status === 'not_executed',
);

const splitStatusColor = computed(() => {
  const status = splitConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const trainParquetUrl = computed(
  () => outputResponseData.value?.parquet_file_url ?? null,
);

const testParquetUrl = computed(
  () => outputResponseData.value?.test_parquet_file_url ?? null,
);

const resultPreviewKey = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return 'no-response';
  return [
    rd.parquet_file_id,
    rd.test_parquet_file_id,
    rd.stats?.rows,
    rd.test_stats?.rows,
    splitConfig.value?.status,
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

const stratifyColumnHint = computed(() => {
  if (stratifyColumn.value) return 'Column used for stratified sampling.';
  if (parentMlTarget.value) {
    return `Leave empty to use parent target "${parentMlTarget.value}" from Feature Select.`;
  }
  return 'Required when stratify is on unless parent provides ml_config.target_column.';
});

function formatFraction(value) {
  if (value == null || Number.isNaN(value)) return '—';
  return `${(Number(value) * 100).toFixed(1)}%`;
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

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    test_size: testSize.value,
    random_state: randomState.value,
    shuffle: shuffle.value,
    stratify: stratify.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (trainSize.value != null && trainSize.value !== '' && !Number.isNaN(trainSize.value)) {
    payload.train_size = trainSize.value;
  }

  if (stratify.value && stratifyColumn.value) {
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
  stratify.value = normalizeBool(fd.stratify, false);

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
  }),
  ({ fd, cols }) => {
    if (!cols.length) return;
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(availableColumns, (cols) => {
  if (stratifyColumn.value && !cols.includes(stratifyColumn.value)) {
    stratifyColumn.value = null;
  }
});

watch(shuffle, (enabled) => {
  if (!enabled) stratify.value = false;
});

watch(resultPreviewKey, async () => {
  if (!hasResultTable.value) return;
  await nextTick();
  await resultPreviewRef.value?.renderPlot?.();
});

async function handleRun() {
  if (testSize.value == null || Number.isNaN(testSize.value)) {
    $q.notify({ type: 'warning', message: 'Enter a valid test size' });
    return;
  }

  if (stratify.value && !shuffle.value) {
    $q.notify({ type: 'warning', message: 'Stratified split requires shuffle to be enabled' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    await resultPreviewRef.value?.renderPlot?.();
    $q.notify({ type: 'positive', message: 'Train/test split completed' });
  } catch {
    $q.notify({ type: 'negative', message: 'Split failed' });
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

.split-data-banner,
.split-data-pass-through {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.split-data-pass-through {
  background: rgba(148, 163, 184, 0.08);
  border-color: rgba(148, 163, 184, 0.2);
}

.split-data-banner :deep(code),
.split-data-pass-through :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.split-data-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>

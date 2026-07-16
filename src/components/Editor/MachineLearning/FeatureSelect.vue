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
        Connect this node to a table from an earlier step (Read CSV, Read Excel, Schema Editor,
        Filter, Cleaning, or Split Data) so column names are available for schema configuration.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Source table"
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
          name="tune"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Define the modeling schema: target, task type, feature columns (including categoricals),
          ID passthrough, and ignored columns. This node does not transform data — run Preprocess
          downstream for encoding, scaling, and optional statistical feature selection.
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
              hint="Required to save the schema."
            >
              <template #prepend>
                <q-icon name="flag" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              v-model="taskType"
              :options="TASK_TYPE_OPTIONS"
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
              hint="Passthrough — kept in output, not used as a feature."
            >
              <template #prepend>
                <q-icon name="badge" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-select
              :model-value="excludeColumns"
              :options="excludeColumnOptions"
              label="Ignored columns (optional)"
              multiple
              use-chips
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Dropped from features — not imputed or encoded."
              @update:model-value="excludeColumns = normalizeMultiSelect($event)"
            >
              <template #prepend>
                <q-icon name="block" />
              </template>
            </q-select>
          </div>
        </div>

        <q-select
          :model-value="featureColumns"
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
          hint="Leave empty for all columns except target, ID, and ignored. Strings allowed."
          @update:model-value="featureColumns = normalizeMultiSelect($event)"
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
        </q-select>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply schema"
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
                Schema summary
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
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Features</q-item-label>
              <q-item-label>
                {{ mlConfig.n_selected }} / {{ mlConfig.n_candidates }} columns
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="mlConfig.selected_features?.length">
            <q-item-section>
              <q-item-label caption>Selected feature names</q-item-label>
              <q-item-label class="text-caption">
                {{ mlConfig.selected_features.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="mlConfig.passthrough_columns?.length">
            <q-item-section>
              <q-item-label caption>Passthrough</q-item-label>
              <q-item-label class="text-caption">
                {{ mlConfig.passthrough_columns.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <div
        v-if="resultPlaceholderMessage"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="schema"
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
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';

defineOptions({ name: 'FeatureSelectNodePanel' });

const TASK_TYPE_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Classification', value: 'classification' },
  { label: 'Regression', value: 'regression' },
];

const ALLOWED_TASK_TYPES = new Set(TASK_TYPE_OPTIONS.map((o) => o.value));

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const targetColumn = ref(null);
const idColumn = ref(null);
const excludeColumns = ref([]);
const featureColumns = ref([]);
const taskType = ref('auto');
const running = ref(false);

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

const upstreamColumnsKey = computed(
  () => availableColumns.value.join('\0'),
);

const formRestoreKey = computed(() => {
  const fd = nodeItem.value?.formData;
  if (!fd || typeof fd !== 'object') return '';
  return JSON.stringify({
    target_column: fd.target_column ?? fd.targetColumn ?? null,
    id_column: fd.id_column ?? fd.idColumn ?? null,
    exclude_columns: fd.exclude_columns ?? fd.excludeColumns ?? null,
    feature_columns: fd.feature_columns ?? fd.featureColumns ?? null,
    task_type: fd.task_type ?? fd.taskType ?? null,
  });
});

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

const mlConfig = computed(() => outputResponseData.value?.ml_config ?? null);

const resultPlaceholderMessage = computed(() => {
  if (running.value || mlConfig.value) return '';
  return 'Set a target column and apply schema to validate features for downstream Preprocess.';
});

const canRun = computed(() => Boolean(targetColumn.value));

function normalizeStringList(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.map((c) => String(c)).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(',').map((c) => c.trim()).filter(Boolean);
  }
  return [];
}

function normalizeMultiSelect(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
  return [value];
}

function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    target_column: targetColumn.value,
    task_type: taskType.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (idColumn.value) payload.id_column = idColumn.value;
  if (excludeColumns.value.length) payload.exclude_columns = [...excludeColumns.value];
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];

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
    fd.exclude_columns ?? fd.excludeColumns ?? fd.ignored_columns ?? fd.ignoredColumns,
  ).filter((c) => availableColumns.value.includes(c));

  featureColumns.value = normalizeStringList(
    fd.feature_columns ?? fd.featureColumns,
  ).filter((c) => availableColumns.value.includes(c));

  taskType.value = ALLOWED_TASK_TYPES.has(fd.task_type ?? fd.taskType)
    ? (fd.task_type ?? fd.taskType)
    : 'auto';
}

watch(
  [formRestoreKey, upstreamColumnsKey],
  () => {
    if (!availableColumns.value.length) return;
    restoreFromFormData(nodeItem.value?.formData);
  },
  { immediate: true },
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

async function handleRun() {
  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Feature schema saved' });
  } catch {
    $q.notify({ type: 'negative', message: 'Feature schema failed' });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  targetColumn.value = null;
  idColumn.value = null;
  excludeColumns.value = [];
  featureColumns.value = [];
  taskType.value = 'auto';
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

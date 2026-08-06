<template>
  <div class="editor-node-panel predict-node-container">
    <div
      v-if="incomingCount === 0"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect <strong>two</strong> nodes to this node's left port — an
        <strong>Evaluation</strong> node (model) and a <strong>data</strong> node
        (Read CSV/JSON/Excel, Get API, Cleaning, Schema Editor, or similar).
      </div>
    </div>

    <div
      v-else-if="incomingCount === 1"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="hourglass_top"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Waiting for a second connection — connect Evaluation (model) and a prepared
        data node, then run both upstream nodes.
      </div>
    </div>

    <div
      v-else-if="incomingCount > 2"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="warning"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        This node accepts <strong>two</strong> incoming connections only.
        Remove extra wires from the left port on the canvas.
      </div>
    </div>

    <template v-else>
      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-6">
          <div class="upstream-preview">
            <PlotlyTablePreview
              v-if="hasModelTablePreview"
              title="Model source"
              :response-data="modelSourceNode?.response_data"
              show-row-toggle
              v-model:preview-max-rows="previewMaxRows"
            >
              <template #heading-actions>
                <q-chip
                  v-if="modelSourceNode"
                  dense
                  size="sm"
                  class="q-ml-sm"
                >
                  {{ modelSourceNode.name }}
                </q-chip>
              </template>
            </PlotlyTablePreview>
            <div
              v-else-if="modelSourceNode"
              class="editor-node-placeholder upstream-preview__empty"
            >
              <q-icon
                name="model_training"
                size="2em"
                class="q-mb-sm"
              />
              <div class="text-body2">
                Run the model source node so a completed model is available.
              </div>
              <q-chip
                dense
                size="sm"
                class="q-mt-sm"
              >
                {{ modelSourceNode.name }}
              </q-chip>
            </div>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Connect Evaluation, Train, or Load Model for the trained model.
              </div>
            </div>
            <div
              v-if="modelStatsSummary"
              class="upstream-preview__meta text-caption q-mt-xs"
            >
              {{ modelStatsSummary }}
            </div>
          </div>
        </div>
        <div class="col-12 col-md-6">
          <div class="upstream-preview">
            <PlotlyTablePreview
              v-if="hasDataTablePreview"
              title="Inference data"
              :response-data="dataPreviewResponse"
              show-row-toggle
              v-model:preview-max-rows="previewMaxRows"
            >
              <template #heading-actions>
                <q-chip
                  v-if="dataSourceNode"
                  dense
                  size="sm"
                  class="q-ml-sm"
                >
                  {{ dataSourceNode.name }}
                </q-chip>
              </template>
            </PlotlyTablePreview>
            <div
              v-else-if="dataSourceNode"
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the connected data source node to show an inference preview.
              </div>
              <q-chip
                dense
                size="sm"
                class="q-mt-sm"
              >
                {{ dataSourceNode.name }}
              </q-chip>
            </div>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Connect a data pipeline node (e.g. Get API, Read CSV, Cleaning).
              </div>
            </div>
            <div
              v-if="dataStatsSummary"
              class="upstream-preview__meta text-caption q-mt-xs"
            >
              {{ dataStatsSummary }}
            </div>
          </div>
        </div>
      </div>

      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="online_prediction"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Score prepared rows using a model from Evaluation (or Train / Load Model).
          Connect cleaned inference data from upstream Read, Get API, Cleaning, or
          Schema Editor nodes.
        </p>
      </div>

      <div class="column q-gutter-md q-mb-md">
        <q-expansion-item
          dense
          dark
          icon="tune"
          label="Classification threshold (optional)"
          header-class="predict-expansion-header"
        >
          <div class="column q-gutter-sm q-pa-sm">
            <q-input
              v-model.number="classificationThreshold"
              type="number"
              label="classification_threshold"
              dense
              filled
              dark
              clearable
              :min="0"
              :max="1"
              step="0.01"
              hint="Overrides upstream Threshold Tuner; defaults to 0.5 when unset."
            />
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply prediction"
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
        v-if="predictConfig"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Prediction summary
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="statusColor">
              {{ predictConfig.status ?? 'unknown' }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Task type</q-item-label>
            <q-item-label>{{ predictConfig.task_type ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Prediction column</q-item-label>
            <q-item-label>
              {{ predictConfig.prediction_column ?? predictConfig.target_column ?? '—' }}
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Rows scored</q-item-label>
            <q-item-label>{{ predictConfig.n_rows_scored ?? stats.rows ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Model file id</q-item-label>
            <q-item-label>{{ predictConfig.model_file_id ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Threshold</q-item-label>
            <q-item-label>{{ formatNumber(predictConfig.classification_threshold) }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="labelClassesText">
          <q-item-section>
            <q-item-label caption>Label classes</q-item-label>
            <q-item-label class="text-caption">{{ labelClassesText }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-table
        v-if="distributionRows.length"
        title="Class distribution"
        :rows="distributionRows"
        :columns="DISTRIBUTION_COLUMNS"
        row-key="classLabel"
        dense
        flat
        bordered
        dark
        class="predict-distribution-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      />

      <div
        v-if="hasPredictionPreview"
        class="q-mb-md"
      >
        <PlotlyTablePreview
          ref="predictionPreviewRef"
          title="Predictions"
          :response-data="outputResponseData"
          :loading="previewRefreshing || running"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="previewRefreshing || running"
        />
      </div>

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
        v-if="!hasRunResult && !running && !responseMessage && canRun"
        class="editor-node-placeholder"
      >
        <q-icon
          name="online_prediction"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure prediction options and click <strong>Apply prediction</strong>.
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
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  hasTablePreviewData,
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
} from '../PlotlyTable/plotlyTable.js';

defineOptions({ name: 'PredictNodePanel' });

const DISTRIBUTION_COLUMNS = [
  {
    name: 'classLabel', label: 'Class', field: 'classLabel', align: 'left', sortable: true,
  },
  {
    name: 'count', label: 'Count', field: 'count', align: 'right', sortable: true,
  },
];

const MODEL_SOURCE_IDS = new Set([
  'train',
  'evaluation',
  'evaluate',
  'load_model',
  'save_model',
]);

const DATA_SOURCE_IDS = new Set([
  'read_csv',
  'read_json',
  'read_excel',
  'get_api',
  'filter',
  'cleaning',
  'schema_editor',
  'aggregation',
  'merge',
  'join',
  'join_merge',
  'fuzzy_join',
  'flatten',
  'inspect',
  'rest_api',
  'preprocess',
  'preprocessing',
]);

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const classificationThreshold = ref(null);
const running = ref(false);
const previewRefreshing = ref(false);
const predictionPreviewRef = ref(null);
let skipPreviewRefresh = false;

const modelSourceHtmlId = ref(null);
const dataSourceHtmlId = ref(null);

function normalizeNumber(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

function formatNumber(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function nodeOriginalId(node) {
  return String(node?.original_id || '').trim().toLowerCase();
}

function isModelSourceNode(node) {
  if (!node) return false;
  if (MODEL_SOURCE_IDS.has(nodeOriginalId(node))) return true;
  const rd = node.response_data || {};
  return Boolean(
    rd.model_file_id
    && (rd.train_config || rd.trainConfig || rd.eval_config || rd.evalConfig),
  );
}

function isDataSourceNode(node) {
  if (!node || isModelSourceNode(node)) return false;
  if (DATA_SOURCE_IDS.has(nodeOriginalId(node))) return true;
  return Boolean(node.response_data?.parquet_file_id);
}

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

function modelContextSummary(node) {
  if (!node) return '';
  const rd = node.response_data || {};
  const evalCfg = rd.eval_config || rd.evalConfig || {};
  const trainCfg = rd.train_config || rd.trainConfig || {};
  const parts = [];
  const task = evalCfg.task_type || trainCfg.task_type;
  if (task) parts.push(task);
  const modelId = rd.model_file_id || evalCfg.model_file_id;
  if (modelId != null) parts.push(`model #${modelId}`);
  const status = evalCfg.status || trainCfg.status;
  if (status) parts.push(status);
  return parts.join(' · ');
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnections = computed(() => {
  if (!nodeItem.value?.workflow || !nodeItem.value?.html_id) return [];
  return editorStore.connections
    .filter(
      (c) => c.workflow === nodeItem.value.workflow
        && c.targetId === nodeItem.value.html_id,
    )
    .sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
});

const incomingCount = computed(() => incomingConnections.value.length);

function nodeByHtmlId(htmlId) {
  if (!htmlId) return null;
  return editorStore.node_items.find((n) => n.html_id === htmlId) ?? null;
}

const orderedSourceNodes = computed(() => incomingConnections.value
  .map((c) => nodeByHtmlId(c.sourceId))
  .filter(Boolean));

const connectedSourceHtmlIds = computed(() => new Set(
  incomingConnections.value.map((c) => c.sourceId).filter(Boolean),
));

/**
 * Works out which connected node fills a slot: an explicit choice first, then
 * a node that identifies itself as the right kind, then connection order.
 *
 * `conflicts` is what stops the positional fallback from pressing a node into
 * the wrong slot. The fallback exists for inputs that identify as neither
 * (a node whose response carries no recognisable shape), but a node that
 * positively identifies as the *other* role is not one of those — filling the
 * data slot with a second Train node offers a run the backend can only
 * reject. Leaving the slot empty surfaces it here instead.
 */
function resolveSourceNode(explicitHtmlId, matcher, fallbackIndex, conflicts) {
  const explicit = nodeByHtmlId(explicitHtmlId);
  if (explicit?.html_id && connectedSourceHtmlIds.value.has(explicit.html_id)) {
    return explicit;
  }

  const matched = orderedSourceNodes.value.find((node) => matcher(node));
  if (matched) return matched;

  const count = incomingCount.value;
  if (count === 0) return null;
  if (count === 1) {
    const only = orderedSourceNodes.value[0] ?? null;
    return matcher(only) ? only : null;
  }

  const candidate = orderedSourceNodes.value[fallbackIndex] ?? null;
  if (!candidate || conflicts?.(candidate)) return null;
  return candidate;
}

const modelSourceNode = computed(
  () => resolveSourceNode(modelSourceHtmlId.value, isModelSourceNode, 0, isDataSourceNode),
);

const dataSourceNode = computed(
  () => resolveSourceNode(dataSourceHtmlId.value, isDataSourceNode, 1, isModelSourceNode),
);

const hasModelSource = computed(() => Boolean(modelSourceNode.value));
const hasDataSource = computed(() => Boolean(dataSourceNode.value));

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const hasModelTablePreview = computed(
  () => hasTablePreviewData(modelSourceNode.value?.response_data),
);

const dataPreviewResponse = computed(
  () => dataSourceNode.value?.response_data ?? null,
);

const hasDataTablePreview = computed(
  () => hasTablePreviewData(dataPreviewResponse.value),
);

const modelStatsSummary = computed(() => modelContextSummary(modelSourceNode.value));
const dataStatsSummary = computed(() => statsSummary(dataSourceNode.value));

const predictConfig = computed(
  () => outputResponseData.value?.predict_config ?? null,
);

const stats = computed(
  () => outputResponseData.value?.stats ?? {},
);

const hasRunResult = computed(
  () => predictConfig.value?.status === 'complete',
);

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const hasPredictionPreview = computed(
  () => hasTablePreviewData(outputResponseData.value),
);

const distributionRows = computed(() => {
  const dist = stats.value?.class_distribution;
  if (!dist || typeof dist !== 'object') return [];
  return Object.entries(dist).map(([classLabel, count]) => ({
    classLabel,
    count,
  }));
});

const labelClassesText = computed(() => {
  const classes = predictConfig.value?.label_classes;
  if (!Array.isArray(classes) || !classes.length) return '';
  return classes.join(', ');
});

const statusColor = computed(() => {
  const status = predictConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const canRun = computed(() => {
  if (incomingCount.value !== 2) return false;
  return hasModelSource.value && hasDataSource.value;
});

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  classificationThreshold.value = normalizeNumber(
    fd.classification_threshold ?? fd.classificationThreshold,
  );
  modelSourceHtmlId.value = fd.model_source_html_id ?? fd.modelSourceHtmlId ?? null;
  dataSourceHtmlId.value = fd.data_source_html_id ?? fd.dataSourceHtmlId ?? null;
  const previewRows = readPreviewMaxRowsFromFormData(fd);
  if (previewRows != null) {
    skipPreviewRefresh = true;
    previewMaxRows.value = previewRows;
    skipPreviewRefresh = false;
  }
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };

  if (modelSourceNode.value) {
    payload.model_source_html_id = modelSourceNode.value.html_id;
    payload.model_node_item_id = modelSourceNode.value.id;
  }

  if (dataSourceNode.value) {
    payload.data_source_html_id = dataSourceNode.value.html_id;
    payload.data_node_item_id = dataSourceNode.value.id;
    payload.input_data = dataSourceNode.value.response_data;
  }

  if (classificationThreshold.value != null) {
    payload.classification_threshold = classificationThreshold.value;
  }
  return payload;
}

function buildRefreshPreviewFormData() {
  const existing = nodeItem.value?.formData;
  const base = (existing && typeof existing === 'object') ? { ...existing } : {};
  delete base.input_data;
  delete base.action;
  delete base.model_file_id;
  delete base.modelFileId;
  delete base.threshold_node_item_id;
  delete base.thresholdNodeItemId;
  return {
    ...base,
    node_item_id: nodeItem.value.id,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
    action: 'refresh_preview',
  };
}

async function renderPredictionPreview() {
  if (predictionPreviewRef.value?.hasPlotlyTable) {
    await predictionPreviewRef.value.renderPlot();
  }
}

async function refreshPredictionPreview() {
  if (!nodeItem.value?.response_data || !hasRunResult.value) return;

  previewRefreshing.value = true;
  try {
    nodeItem.value.formData = buildRefreshPreviewFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderPredictionPreview();
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to refresh prediction preview',
    });
  } finally {
    previewRefreshing.value = false;
  }
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(previewMaxRows, async () => {
  if (skipPreviewRefresh) return;
  if (!hasPredictionPreview.value || !hasRunResult.value) return;
  await refreshPredictionPreview();
});

async function handleRun() {
  if (
    classificationThreshold.value != null
    && (classificationThreshold.value < 0 || classificationThreshold.value > 1)
  ) {
    $q.notify({ type: 'warning', message: 'classification_threshold must be between 0 and 1' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderPredictionPreview();
    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Prediction completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No prediction results returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Prediction failed',
    });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  classificationThreshold.value = null;
  modelSourceHtmlId.value = null;
  dataSourceHtmlId.value = null;
}

const panelBusy = computed(() => running.value || previewRefreshing.value);

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState,
  buildFormPayload: () => buildFormData(),
  isBusy: panelBusy,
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

.predict-expansion-header {
  color: #e2e8f0;
}

.predict-distribution-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

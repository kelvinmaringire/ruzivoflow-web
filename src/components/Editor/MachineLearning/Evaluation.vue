<template>
  <div class="editor-node-panel evaluation-node-container">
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
        {{ upstreamEmptyMessage }}
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasHoldoutPreview"
          v-model:preview-max-rows="previewMaxRows"
          title="Holdout data"
          :response-data="holdoutPreviewResponse"
          show-row-toggle
        />
        <div
          v-else-if="holdoutStatsSummary"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="table_view"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Holdout data resolved from Split Data upstream.
          </div>
        </div>
        <div
          v-else-if="!parentTrainContext?.trainComplete"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="model_training"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected Train node so a completed model is available for evaluation.
          </div>
        </div>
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
            Connect after Train and run Split Data so holdout metadata is available.
          </div>
        </div>
        <div
          v-if="holdoutStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ holdoutStatsSummary }}
        </div>
      </div>

      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="analytics"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Evaluate a saved LightGBM model on the holdout split. Raw test rows from Split
          Data are transformed with the upstream Preprocess artifact, then scored — no
          retraining.
        </p>
      </div>

      <div class="column q-gutter-md q-mb-md">
        <q-select
          v-model="average"
          :options="AVERAGE_OPTIONS"
          option-label="displayLabel"
          label="Average"
          emit-value
          map-options
          dense
          filled
          dark
          :hint="averageFieldHint"
        >
          <template #prepend>
            <q-icon name="tune" />
          </template>
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section>
                <q-item-label>{{ scope.opt.label }}</q-item-label>
                <q-item-label caption>{{ scope.opt.description }}</q-item-label>
              </q-item-section>
            </q-item>
          </template>
        </q-select>

        <q-expansion-item
          v-if="resolvedTaskType === 'classification'"
          dense
          dark
          icon="tune"
          label="Classification threshold (optional)"
          header-class="evaluation-expansion-header"
        >
          <div class="column q-gutter-sm q-pa-sm">
            <q-input
              v-model.number="thresholdNodeItemId"
              type="number"
              label="threshold_node_item_id"
              dense
              filled
              dark
              clearable
              hint="Use optimal threshold from a Threshold Tuner node."
            />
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
              hint="Decision cutoff for confusion matrix; ROC/PR use probabilities. Default 0.5."
            />
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply evaluation"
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
        v-if="summaryConfig"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Evaluation summary
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="evalStatusColor">
              {{ summaryConfig.status ?? 'unknown' }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Task</q-item-label>
            <q-item-label>{{ summaryConfig.task_type ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Target</q-item-label>
            <q-item-label>{{ summaryConfig.target_column ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Samples</q-item-label>
            <q-item-label>{{ summaryConfig.n_samples ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Model file id</q-item-label>
            <q-item-label>{{ summaryConfig.model_file_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Test parquet id</q-item-label>
            <q-item-label>{{ summaryConfig.test_parquet_file_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Preprocessor file id</q-item-label>
            <q-item-label>{{ summaryConfig.preprocessor_file_id ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Train node id</q-item-label>
            <q-item-label>{{ summaryConfig.train_node_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Split node id</q-item-label>
            <q-item-label>{{ summaryConfig.split_node_item_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section v-if="resolvedTaskType === 'classification'">
            <q-item-label caption>Threshold</q-item-label>
            <q-item-label>{{ formatNumber(summaryConfig.classification_threshold) }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Feature count</q-item-label>
            <q-item-label>{{ summaryConfig.feature_names?.length ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section v-if="summaryConfig.average">
            <q-item-label caption>Average</q-item-label>
            <q-item-label>{{ averageDisplayLabel(summaryConfig.average) }}</q-item-label>
          </q-item-section>
          <q-item-section
            v-if="resolvedTaskType === 'classification'
              && summaryConfig.roc_pr_charts_available != null"
          >
            <q-item-label caption>ROC / PR charts</q-item-label>
            <q-item-label>{{ boolLabel(summaryConfig.roc_pr_charts_available) }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-banner
        v-if="warningMessages.length"
        dense
        rounded
        class="bg-warning text-dark q-mb-md"
      >
        <template #avatar>
          <q-icon name="warning" />
        </template>
        <div
          v-for="(msg, idx) in warningMessages"
          :key="idx"
        >
          {{ msg }}
        </div>
      </q-banner>

      <q-table
        v-if="metricRows.length"
        title="Metrics"
        :rows="metricRows"
        :columns="METRIC_COLUMNS"
        row-key="metric"
        dense
        flat
        bordered
        dark
        class="evaluation-metrics-table q-mb-md"
        :pagination="{ rowsPerPage: 12 }"
      >
        <template #body-cell-metric="props">
          <q-td
            :props="props"
            class="evaluation-metrics-table__metric"
          >
            <span class="evaluation-metrics-table__name">{{ props.row.metricName }}</span>
            <span
              v-if="props.row.metricHelp"
              class="evaluation-metrics-table__help"
            > ({{ props.row.metricHelp }})</span>
          </q-td>
        </template>
        <template #body-cell-value="props">
          <q-td :props="props">
            {{ props.row.formattedValue }}
          </q-td>
        </template>
      </q-table>

      <div class="chart-result-section upstream-preview q-mt-md">
        <div
          v-if="responseMessage && !activeFigure && !running"
          class="editor-node-placeholder upstream-preview__empty q-mb-md"
        >
          <q-icon
            name="info"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            {{ responseMessage }}
          </div>
        </div>

        <div
          v-if="figureOptions.length"
          class="q-mb-sm"
        >
          <q-select
            v-model="selectedFigureKey"
            :options="figureOptions"
            label="Chart"
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="query_stats" />
            </template>
          </q-select>
        </div>

        <section
          v-show="activeFigure || running"
          class="evaluation-plot-section"
        >
          <div class="text-subtitle2 text-weight-medium row items-center no-wrap q-mb-xs">
            <q-icon
              name="insights"
              size="sm"
              class="q-mr-xs"
            />
            <span>{{ activeChartTitle }}</span>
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
              v-if="activeFigure"
              flat
              dense
              no-caps
              color="primary"
              icon="open_in_new"
              label="Expand"
              class="evaluation-expand-btn"
              @click="openChartPreview"
            >
              <q-tooltip>Open chart in a larger view</q-tooltip>
            </q-btn>
          </div>
          <div
            ref="plotHostRef"
            class="evaluation-plot-host"
            :class="{ 'evaluation-plot-host--loading': running }"
          />
        </section>

        <div
          v-if="!activeFigure && !running && !responseMessage"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="analytics"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Configure options and click <strong>Apply evaluation</strong> to score the holdout set.
          </div>
        </div>
      </div>

      <q-dialog
        v-model="chartPreviewOpen"
        :maximized="chartPreviewMaximized"
        transition-show="slide-up"
        transition-hide="slide-down"
        class="evaluation-preview-dialog"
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
              <span>{{ activeChartTitle }}</span>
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
              class="evaluation-plot-host evaluation-plot-host--dialog"
            />
          </q-card-section>
        </q-card>
      </q-dialog>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { usePlotlyFigureHost } from 'src/components/Editor/Visualization/utils/usePlotlyFigureHost';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  hasTablePreviewData,
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
} from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'EvaluationNodePanel' });

const AVERAGE_OPTIONS = [
  {
    value: 'weighted',
    label: 'Weighted',
    displayLabel: 'Weighted (larger classes count more — good default)',
    description: 'Each class contributes in proportion to how many holdout examples it has.',
  },
  {
    value: 'macro',
    label: 'Macro',
    displayLabel: 'Macro (every class counts equally)',
    description: 'Treats rare and common classes the same when averaging precision, recall, and F1.',
  },
  {
    value: 'micro',
    label: 'Micro',
    displayLabel: 'Micro (pool all predictions into one score)',
    description: 'Adds up correct and incorrect predictions across classes, then scores once.',
  },
];

const TRAIN_SOURCE_IDS = new Set(['train']);

/** Plain-language help for evaluation metrics (classification + regression). */
const EVALUATION_METRIC_HELP = {
  accuracy: 'correct predictions ÷ total — higher is better (0–1)',
  precision: 'of positive predictions, how many were right — higher is better (0–1)',
  recall: 'of actual positives, how many were found — higher is better (0–1)',
  f1: 'balance of precision and recall — higher is better (0–1)',
  roc_auc: 'how well positives rank above negatives — higher is better (0–1); 0.5 is random',
  pr_auc: 'area under precision–recall curve — higher is better (0–1)',
  roc_auc_ovr: 'multiclass ROC score (one-vs-rest) — higher is better (0–1)',
  mae: 'typical prediction error in target units — lower is better',
  mse: 'average squared error — penalizes big mistakes more — lower is better',
  rmse: 'typical error in same units as the target — lower is better',
  r2: 'share of variance explained — higher is better; 1 is perfect, 0 is baseline',
  n_samples: 'number of holdout rows scored — count, not a quality score',
  n_classes: 'number of distinct classes in the target — count',
  confusion_matrix: 'correct vs incorrect counts for each actual/predicted class',
  confusion_matrix_labels: 'class names for confusion matrix rows and columns',
};

/** Display order — most important scores first (task-specific). */
const CLASSIFICATION_METRIC_ORDER = [
  'accuracy',
  'precision',
  'recall',
  'f1',
  'roc_auc',
  'pr_auc',
  'roc_auc_ovr',
  'n_samples',
  'n_classes',
  'confusion_matrix',
  'confusion_matrix_labels',
];

const REGRESSION_METRIC_ORDER = [
  'r2',
  'rmse',
  'mae',
  'mse',
  'n_samples',
];

const METRIC_COLUMNS = [
  {
    name: 'metric',
    label: 'Metric',
    field: 'metricName',
    align: 'left',
    sortable: false,
    style: 'white-space: normal',
  },
  {
    name: 'value', label: 'Value', field: 'formattedValue', align: 'right', sortable: false,
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();
const { previewMaxRows } = useNodeTablePreviewRows();

const average = ref('weighted');
const thresholdNodeItemId = ref(null);
const classificationThreshold = ref(null);
const selectedFigureKey = ref(null);
const running = ref(false);

function normalizeTaskType(raw) {
  const value = String(raw || '').trim().toLowerCase();
  return value === 'classification' || value === 'regression' ? value : null;
}

function normalizeAverage(raw) {
  const value = String(raw || '').trim().toLowerCase();
  return AVERAGE_OPTIONS.some((o) => o.value === value) ? value : 'weighted';
}

function averageDisplayLabel(value) {
  const normalized = normalizeAverage(value);
  const option = AVERAGE_OPTIONS.find((o) => o.value === normalized);
  if (option) return option.displayLabel;
  const raw = String(normalized || '').replace(/_/g, ' ');
  if (!raw) return '—';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function normalizeOptionalNumber(raw) {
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

function prettifyKey(key) {
  const raw = String(key || '').replace(/_/g, ' ').replace(/-/g, ' ');
  if (!raw) return '';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function evaluationMetricParts(key) {
  const normalized = String(key || '').trim().toLowerCase();
  const name = prettifyKey(normalized);
  const help = EVALUATION_METRIC_HELP[normalized] ?? null;
  return { name, help };
}

function metricDisplayOrder(key, taskType) {
  const order = taskType === 'regression'
    ? REGRESSION_METRIC_ORDER
    : CLASSIFICATION_METRIC_ORDER;
  const index = order.indexOf(String(key || '').trim().toLowerCase());
  return index >= 0 ? index : order.length;
}

function formatMetricValue(value) {
  if (value == null) return '—';
  if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
      return value.toExponential(3);
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function boolLabel(value) {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '—';
}

function pickFromObjects(objects, ...keys) {
  const foundKey = keys.find((key) => objects.some((obj) => {
    if (!obj || typeof obj !== 'object') return false;
    const value = obj[key];
    return value != null && value !== '';
  }));
  if (!foundKey) return null;
  const source = objects.find((obj) => {
    if (!obj || typeof obj !== 'object') return false;
    const value = obj[foundKey];
    return value != null && value !== '';
  });
  return source?.[foundKey] ?? null;
}

function isSplitDataNode(node) {
  if (!node) return false;
  const originalId = String(node.original_id || '').toLowerCase();
  if (originalId === 'split_data' || originalId === 'split-data') return true;
  return String(node.original_name || '').trim().toLowerCase() === 'split data';
}

function findUpstreamSplitNodeItemId(startNode) {
  if (!startNode?.workflow || !startNode?.html_id) return null;

  const workflowId = startNode.workflow;
  const items = editorStore.node_items.filter((n) => n.workflow === workflowId);
  const connections = editorStore.connections.filter((c) => c.workflow === workflowId);
  const visited = new Set();
  const queue = [startNode.html_id];

  while (queue.length > 0) {
    const htmlId = queue.shift();
    if (!visited.has(htmlId)) {
      visited.add(htmlId);

      const item = items.find((n) => n.html_id === htmlId);
      if (item && isSplitDataNode(item)) {
        const rd = item.response_data ?? {};
        const splitCfg = rd.split_config ?? rd.splitConfig ?? {};
        const testId = rd.test_parquet_file_id ?? rd.testParquetFileId;
        if (splitCfg.status === 'complete' || testId != null) {
          return item.id;
        }
      }

      connections
        .filter((c) => c.targetId === htmlId)
        .forEach((c) => queue.push(c.sourceId));
    }
  }

  return null;
}

function isPreprocessNode(node) {
  if (!node) return false;
  const originalId = String(node.original_id || '').toLowerCase();
  if (originalId === 'preprocess') return true;
  return String(node.original_name || '').trim().toLowerCase() === 'preprocess';
}

function findUpstreamPreprocessorFileId(startNode) {
  if (!startNode?.workflow || !startNode?.html_id) return null;

  const workflowId = startNode.workflow;
  const items = editorStore.node_items.filter((n) => n.workflow === workflowId);
  const connections = editorStore.connections.filter((c) => c.workflow === workflowId);
  const visited = new Set();
  const queue = [startNode.html_id];

  while (queue.length > 0) {
    const htmlId = queue.shift();
    if (!visited.has(htmlId)) {
      visited.add(htmlId);

      const item = items.find((n) => n.html_id === htmlId);
      if (item && isPreprocessNode(item)) {
        const rd = item.response_data ?? {};
        const prepId = rd.preprocessor_file_id ?? rd.preprocessorFileId;
        if (prepId != null) return prepId;
      }

      connections
        .filter((c) => c.targetId === htmlId)
        .forEach((c) => queue.push(c.sourceId));
    }
  }

  return null;
}

function isTrainSourceNode(node) {
  if (!node) return false;
  if (TRAIN_SOURCE_IDS.has(String(node.original_id || '').toLowerCase())) return true;
  return String(node.original_name || '').trim().toLowerCase() === 'train';
}

function getTrainContextFromNode(node) {
  if (!isTrainSourceNode(node)) return null;
  const rd = node?.response_data ?? {};
  const modelFileId = rd.model_file_id ?? rd.modelFileId;
  const trainConfig = rd.train_config ?? rd.trainConfig ?? {};
  return {
    modelFileId: modelFileId != null ? Number(modelFileId) : null,
    trainConfig,
    trainComplete: trainConfig.status === 'complete' && modelFileId != null,
    nodeId: node.id,
  };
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

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const evalConfig = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return null;
  return rd.eval_config ?? rd.evalConfig ?? null;
});

const upstreamSplitNodeItemId = computed(
  () => findUpstreamSplitNodeItemId(sourceNodeItem.value),
);

const splitNodeItem = computed(() => {
  const splitId = evalConfig.value?.split_node_item_id
    ?? evalConfig.value?.splitNodeItemId
    ?? upstreamSplitNodeItemId.value;
  if (splitId == null) return null;
  return editorStore.node_items.find((n) => n.id === splitId) ?? null;
});

const splitHoldoutMeta = computed(() => {
  const rd = splitNodeItem.value?.response_data ?? {};
  const testStats = rd.test_stats ?? rd.testStats ?? {};
  const splitCfg = rd.split_config ?? rd.splitConfig ?? {};
  return {
    test_parquet_file_id: rd.test_parquet_file_id ?? rd.testParquetFileId ?? null,
    test_rows: testStats.rows ?? splitCfg.test_rows ?? null,
    train_parquet_file_id: rd.parquet_file_id ?? rd.parquetFileId ?? null,
  };
});

const parentTrainContext = computed(
  () => getTrainContextFromNode(sourceNodeItem.value),
);

const hasUpstreamData = computed(
  () => Boolean(incomingConnection.value && isTrainSourceNode(sourceNodeItem.value)),
);

const upstreamEmptyMessage = computed(() => {
  if (!incomingConnection.value) {
    return 'Connect this node directly after Train. Holdout rows and the preprocessor artifact are resolved automatically from upstream steps.';
  }
  if (!isTrainSourceNode(sourceNodeItem.value)) {
    return 'Evaluation must connect directly to a Train node.';
  }
  return 'Connect this node directly after Train. Holdout rows and the preprocessor artifact are resolved automatically from upstream steps.';
});

const summaryConfig = computed(() => {
  const rd = outputResponseData.value ?? {};
  const ec = evalConfig.value ?? {};
  const metrics = rd.metrics ?? {};
  const parent = parentTrainContext.value;
  const trainConfig = parent?.trainConfig ?? {};
  const splitMeta = splitHoldoutMeta.value;
  const preprocessFileId = findUpstreamPreprocessorFileId(sourceNodeItem.value);
  const taskType = pickFromObjects(
    [ec, trainConfig],
    'task_type',
    'taskType',
  );
  const isClassification = normalizeTaskType(taskType) === 'classification';
  const resolvedThreshold = pickFromObjects(
    [ec],
    'classification_threshold',
    'classificationThreshold',
  ) ?? classificationThreshold.value ?? (isClassification ? 0.5 : null);

  if (ec.status === 'complete') {
    return {
      ...ec,
      task_type: taskType ?? ec.task_type ?? ec.taskType,
      n_samples: ec.n_samples ?? ec.nSamples ?? metrics.n_samples,
      classification_threshold: resolvedThreshold,
      feature_names: ec.feature_names ?? ec.featureNames,
    };
  }

  return {
    ...ec,
    status: ec.status ?? 'not_executed',
    task_type: taskType,
    target_column: pickFromObjects([ec, trainConfig], 'target_column', 'targetColumn'),
    n_samples: ec.n_samples ?? ec.nSamples ?? splitMeta.test_rows,
    model_file_id: pickFromObjects([ec], 'model_file_id', 'modelFileId') ?? parent?.modelFileId,
    test_parquet_file_id: pickFromObjects(
      [ec, splitMeta],
      'test_parquet_file_id',
      'testParquetFileId',
    ),
    preprocessor_file_id: pickFromObjects(
      [ec, trainConfig],
      'preprocessor_file_id',
      'preprocessorFileId',
    ) ?? preprocessFileId,
    train_node_id: ec.train_node_id ?? ec.trainNodeId ?? parent?.nodeId,
    split_node_item_id: ec.split_node_item_id
      ?? ec.splitNodeItemId
      ?? upstreamSplitNodeItemId.value,
    classification_threshold: resolvedThreshold,
    average: ec.average,
    feature_names: ec.feature_names ?? ec.featureNames,
    roc_pr_charts_available: ec.roc_pr_charts_available ?? ec.rocPrChartsAvailable,
  };
});

const canRun = computed(() => Boolean(parentTrainContext.value?.trainComplete));

const plotlyFigures = computed(
  () => outputResponseData.value?.plotly_figures ?? {},
);

const activeFigure = computed(() => {
  if (selectedFigureKey.value && plotlyFigures.value[selectedFigureKey.value]) {
    return plotlyFigures.value[selectedFigureKey.value];
  }
  const rd = outputResponseData.value;
  return rd?.plotly_figure ?? rd?.figure ?? null;
});

const hasRunResult = computed(
  () => evalConfig.value?.status === 'complete',
);

const evalStatusColor = computed(() => {
  const status = summaryConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const resolvedTaskType = computed(
  () => normalizeTaskType(
    summaryConfig.value?.task_type ?? parentTrainContext.value?.trainConfig?.task_type,
  ),
);

const averageFieldHint = computed(() => {
  if (resolvedTaskType.value === 'regression') {
    return 'Only affects classification metrics (precision, recall, F1). Ignored for regression scores.';
  }
  return 'How per-class precision, recall, and F1 are combined into one number.';
});

const warningMessages = computed(() => {
  const raw = outputResponseData.value?.warnings ?? [];
  if (!Array.isArray(raw)) return [];
  return raw
    .map((w) => (typeof w === 'string' ? w : w?.message))
    .filter(Boolean);
});

const figureOptions = computed(() => Object.keys(plotlyFigures.value || {}).map((key) => ({
  label: prettifyKey(key),
  value: key,
})));

/**
 * The raw holdout rows the backend previewed for this node. It keeps them off
 * `plotly_figure` — that carries the evaluation chart — so the table is rebuilt
 * here into the shape PlotlyTablePreview reads.
 */
const holdoutPreviewResponse = computed(() => {
  const rd = outputResponseData.value;
  const figure = rd?.holdout_preview ?? rd?.holdoutPreview;
  if (!figure) return null;
  return {
    plotly_figure: figure,
    stats: rd.stats ?? null,
    preview_max_rows: rd.preview_max_rows ?? previewMaxRows.value,
  };
});

const hasHoldoutPreview = computed(
  () => hasTablePreviewData(holdoutPreviewResponse.value),
);

const holdoutStatsSummary = computed(() => {
  const splitMeta = splitHoldoutMeta.value;
  const stats = outputResponseData.value?.stats;
  const parts = [];
  const testParquetId = summaryConfig.value?.test_parquet_file_id;
  if (testParquetId != null) parts.push(`test parquet #${testParquetId}`);
  const rows = summaryConfig.value?.n_samples
    ?? splitMeta.test_rows
    ?? stats?.rows;
  if (rows != null) parts.push(`${rows} rows`);
  if (stats?.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const metricRows = computed(() => {
  const obj = outputResponseData.value?.metrics;
  if (!obj || typeof obj !== 'object') return [];
  const taskType = resolvedTaskType.value;
  return Object.entries(obj)
    .map(([metric, value]) => {
      const { name, help } = evaluationMetricParts(metric);
      return {
        metric,
        metricName: name,
        metricHelp: help,
        formattedValue: formatMetricValue(value),
        sortOrder: metricDisplayOrder(metric, taskType),
      };
    })
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.metric.localeCompare(b.metric);
    });
});

const figureRenderKey = computed(() => {
  const fig = activeFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      selected: selectedFigureKey.value,
      n: fig.data?.length ?? 0,
    });
  } catch {
    return 'plot';
  }
});

const activeChartTitle = computed(() => {
  if (selectedFigureKey.value) {
    return prettifyKey(selectedFigureKey.value);
  }
  return 'Evaluation chart';
});

const chartMetaLabel = computed(() => {
  const n = summaryConfig.value?.n_samples;
  if (n == null) return '';
  return `${n} holdout samples`;
});

const {
  chartPreviewOpen,
  chartPreviewMaximized,
  plotHostRef,
  plotDialogHostRef,
  openChartPreview,
  renderPlot,
  renderDialogPlot,
} = usePlotlyFigureHost({
  plotlyFigure: activeFigure,
  plotFigureRenderKey: figureRenderKey,
  chartLogTag: 'Evaluation',
  busy: running,
});

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  const savedPreviewRows = readPreviewMaxRowsFromFormData(fd);
  if (savedPreviewRows != null) previewMaxRows.value = savedPreviewRows;
  average.value = normalizeAverage(fd.average);
  thresholdNodeItemId.value = normalizeOptionalNumber(
    fd.threshold_node_item_id ?? fd.thresholdNodeItemId,
  );
  classificationThreshold.value = normalizeOptionalNumber(
    fd.classification_threshold ?? fd.classificationThreshold,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    average: average.value,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };

  if (thresholdNodeItemId.value != null) {
    payload.threshold_node_item_id = thresholdNodeItemId.value;
  }
  if (classificationThreshold.value != null) {
    payload.classification_threshold = classificationThreshold.value;
  }

  return payload;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(
  () => incomingConnection.value?.sourceId,
  (sourceId) => {
    if (sourceId && props.nodeItemId) {
      void editorStore.fetchNodeItem(props.nodeItemId);
    }
  },
  { immediate: true },
);

watch(
  () => parentTrainContext.value?.trainComplete,
  (complete) => {
    if (complete && props.nodeItemId) {
      void editorStore.fetchNodeItem(props.nodeItemId);
    }
  },
);

watch(figureOptions, (options) => {
  if (!options.length) {
    selectedFigureKey.value = null;
    return;
  }
  if (!selectedFigureKey.value || !options.some((o) => o.value === selectedFigureKey.value)) {
    selectedFigureKey.value = options[0].value;
  }
}, { immediate: true });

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
    await nextTick();
    await renderPlot();
    if (chartPreviewOpen.value) {
      await renderDialogPlot();
    }

    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Evaluation completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No evaluation results returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Evaluation failed',
    });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  average.value = 'weighted';
  thresholdNodeItemId.value = null;
  classificationThreshold.value = null;
  previewMaxRows.value = normalizePreviewRows(null);
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState,
  buildFormPayload: buildFormData,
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

.evaluation-expansion-header {
  color: #e2e8f0;
}

.chart-result-section {
  flex-shrink: 0;
}

.evaluation-expand-btn {
  flex-shrink: 0;
}

.evaluation-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.evaluation-plot-host {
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

.evaluation-plot-host--loading {
  opacity: 0.65;
}

.evaluation-plot-host--dialog {
  flex: 1 1 auto;
  min-height: min(360px, 50vh);
  width: 100%;
}

.evaluation-metrics-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

.evaluation-metrics-table__metric {
  max-width: 420px;
  line-height: 1.35;
  color: var(--enp-text, #e2e8f0);
}

.evaluation-metrics-table__name {
  font-weight: 600;
}

.evaluation-metrics-table__help {
  font-weight: 400;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}
</style>

<style lang="scss">
.evaluation-preview-dialog .q-dialog__inner {
  z-index: 7000;
}
</style>

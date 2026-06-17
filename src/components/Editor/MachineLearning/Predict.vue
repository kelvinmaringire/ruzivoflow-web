<template>
  <div class="editor-node-panel predict-node-container">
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
        Connect this node to input data and run the parent node first.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Input dataset"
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
            Run the upstream node to show input preview.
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
        class="predict-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="online_prediction"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Score rows using a saved LightGBM model with optional preprocessor
          application and optional tuned classification threshold.
        </div>
      </q-banner>

      <div class="column q-gutter-md q-mb-md">
        <q-select
          v-model="applyPreprocessor"
          :options="applyPreprocessorOptions"
          label="apply_preprocessor"
          emit-value
          map-options
          dense
          filled
          dark
          hint="auto detects whether model feature columns already exist."
        >
          <template #prepend>
            <q-icon name="auto_fix_high" />
          </template>
        </q-select>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="modelNodeItemId"
              type="number"
              label="model_node_item_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Preferred when selecting a specific model source node."
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="modelFileId"
              type="number"
              label="model_file_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Direct model override."
            />
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="preprocessorNodeItemId"
              type="number"
              label="preprocessor_node_item_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Use when forcing a specific preprocessor artifact."
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="preprocessorFileId"
              type="number"
              label="preprocessor_file_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Direct preprocessor override."
            />
          </div>
        </div>

        <q-expansion-item
          dense
          dark
          icon="tune"
          label="Classification threshold (optional)"
          header-class="predict-expansion-header"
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
              hint="Fallback is 0.5 if no tuned threshold is supplied."
            />
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run prediction"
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
            <q-item-label caption>Rows scored</q-item-label>
            <q-item-label>{{ predictConfig.n_rows_scored ?? stats.rows ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Used preprocessor</q-item-label>
            <q-item-label>{{ boolLabel(predictConfig.used_preprocessor) }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Model file id</q-item-label>
            <q-item-label>{{ predictConfig.model_file_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Preprocessor file id</q-item-label>
            <q-item-label>{{ predictConfig.preprocessor_file_id ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Threshold</q-item-label>
            <q-item-label>{{ formatNumber(predictConfig.classification_threshold) }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-table
        v-if="distributionRows.length"
        title="Class distribution"
        :rows="distributionRows"
        :columns="distributionColumns"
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
          title="Predictions"
          :response-data="outputResponseData"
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
        v-if="!hasRunResult && !running && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="online_prediction"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure prediction options and click <strong>Run prediction</strong>.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';

defineOptions({ name: 'PredictNodePanel' });

const APPLY_PREPROCESSOR_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'True', value: 'true' },
  { label: 'False', value: 'false' },
];

const DISTRIBUTION_COLUMNS = [
  {
    name: 'classLabel', label: 'Class', field: 'classLabel', align: 'left', sortable: true,
  },
  {
    name: 'count', label: 'Count', field: 'count', align: 'right', sortable: true,
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const applyPreprocessor = ref('auto');
const modelNodeItemId = ref(null);
const modelFileId = ref(null);
const preprocessorNodeItemId = ref(null);
const preprocessorFileId = ref(null);
const thresholdNodeItemId = ref(null);
const classificationThreshold = ref(null);
const running = ref(false);

function normalizeNumber(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

function normalizeApplyPreprocessor(raw) {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes' || v === 'on') return 'true';
  if (v === 'false' || v === '0' || v === 'no' || v === 'off') return 'false';
  return 'auto';
}

function formatNumber(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function boolLabel(value) {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '—';
}

function extractErrorMessage(err) {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (Array.isArray(data)) return data.join(' ');
  return data?.error
    ?? data?.detail
    ?? data?.message
    ?? err?.message
    ?? null;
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

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const predictConfig = computed(
  () => outputResponseData.value?.predict_config
    ?? outputResponseData.value?.predictConfig
    ?? null,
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

const statusColor = computed(() => {
  const status = predictConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const applyPreprocessorOptions = APPLY_PREPROCESSOR_OPTIONS;
const distributionColumns = DISTRIBUTION_COLUMNS;

const canRun = computed(() => hasUpstreamData.value);

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  applyPreprocessor.value = normalizeApplyPreprocessor(
    fd.apply_preprocessor ?? fd.applyPreprocessor,
  );
  modelNodeItemId.value = normalizeNumber(
    fd.model_node_item_id ?? fd.modelNodeItemId ?? fd.train_node_item_id ?? fd.trainNodeItemId,
  );
  modelFileId.value = normalizeNumber(fd.model_file_id ?? fd.modelFileId);
  preprocessorNodeItemId.value = normalizeNumber(
    fd.preprocessor_node_item_id ?? fd.preprocessorNodeItemId,
  );
  preprocessorFileId.value = normalizeNumber(
    fd.preprocessor_file_id ?? fd.preprocessorFileId,
  );
  thresholdNodeItemId.value = normalizeNumber(
    fd.threshold_node_item_id
      ?? fd.thresholdNodeItemId
      ?? fd.threshold_tuner_node_item_id
      ?? fd.thresholdTunerNodeItemId,
  );
  classificationThreshold.value = normalizeNumber(
    fd.classification_threshold
      ?? fd.classificationThreshold
      ?? fd.decision_threshold
      ?? fd.decisionThreshold
      ?? fd.threshold,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    apply_preprocessor: applyPreprocessor.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (modelNodeItemId.value != null) payload.model_node_item_id = modelNodeItemId.value;
  if (modelFileId.value != null) payload.model_file_id = modelFileId.value;
  if (preprocessorNodeItemId.value != null) {
    payload.preprocessor_node_item_id = preprocessorNodeItemId.value;
  }
  if (preprocessorFileId.value != null) payload.preprocessor_file_id = preprocessorFileId.value;
  if (thresholdNodeItemId.value != null) payload.threshold_node_item_id = thresholdNodeItemId.value;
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

async function handleRun() {
  if (!canRun.value) {
    $q.notify({ type: 'warning', message: 'Connect and run an upstream input node first' });
    return;
  }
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
    await editorStore.runNodeItem(nodeItem.value);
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

.predict-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.predict-expansion-header {
  color: #e2e8f0;
}

.predict-distribution-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

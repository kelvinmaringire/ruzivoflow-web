<template>
  <div class="editor-node-panel save-model-container">
    <div
      v-if="!hasUpstreamConnection"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a trained model source, then run the node to export
        a pipeline bundle.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="save-model-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="inventory_2"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Export a single joblib bundle containing LightGBM model text,
          preprocessor artifact, and deployment metadata.
        </div>
      </q-banner>

      <div class="column q-gutter-md q-mb-md">
        <q-input
          v-model="exportName"
          label="export_name (optional)"
          dense
          filled
          dark
          clearable
          hint="Optional human-friendly label stored in pipeline metadata."
        >
          <template #prepend>
            <q-icon name="badge" />
          </template>
        </q-input>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="trainNodeItemId"
              type="number"
              label="train_node_item_id (optional)"
              dense
              filled
              dark
              clearable
              hint="Use when selecting a specific Train/model node."
            />
          </div>
          <div class="col-12 col-sm-4">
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
          <div class="col-12 col-sm-4">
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
          label="Classification threshold override (optional)"
          header-class="save-model-expansion-header"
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
              hint="Override threshold metadata saved into the bundle."
            />
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Export pipeline"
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
        v-if="pipelineMetadata"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Pipeline bundle summary
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="statusColor">
              {{ pipelineMetadata.status ?? 'unknown' }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Task type</q-item-label>
            <q-item-label>{{ pipelineMetadata.task_type ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Target</q-item-label>
            <q-item-label>{{ pipelineMetadata.target_column ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Model format</q-item-label>
            <q-item-label>{{ pipelineMetadata.model_format ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Has preprocessor</q-item-label>
            <q-item-label>{{ boolLabel(pipelineMetadata.has_preprocessor) }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Feature count</q-item-label>
            <q-item-label>{{ pipelineMetadata.feature_names?.length ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Exported at</q-item-label>
            <q-item-label>{{ pipelineMetadata.exported_at ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="pipelineMetadata.classification_threshold != null">
          <q-item-section>
            <q-item-label caption>Classification threshold</q-item-label>
            <q-item-label>
              {{ formatNumber(pipelineMetadata.classification_threshold) }}
            </q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Threshold objective</q-item-label>
            <q-item-label>{{ pipelineMetadata.threshold_objective ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="pipelineFileUrl">
          <q-item-section>
            <q-item-label caption>Bundle artifact</q-item-label>
            <q-item-label>
              <a
                :href="pipelineFileUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="save-model-link"
              >
                Download pipeline bundle (.joblib)
              </a>
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <q-table
        v-if="metadataRows.length"
        title="Bundle metadata details"
        :rows="metadataRows"
        :columns="metadataColumns"
        row-key="key"
        dense
        flat
        bordered
        dark
        class="save-model-metadata-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      />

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
          name="inventory_2"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure options and click <strong>Export pipeline</strong>.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'SaveModelNodePanel' });

const METADATA_COLUMNS = [
  {
    name: 'key', label: 'Key', field: 'key', align: 'left', sortable: true,
  },
  {
    name: 'value', label: 'Value', field: 'value', align: 'left', sortable: false,
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const exportName = ref('');
const trainNodeItemId = ref(null);
const modelFileId = ref(null);
const preprocessorFileId = ref(null);
const classificationThreshold = ref(null);
const running = ref(false);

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

function boolLabel(value) {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '—';
}

function stringifyValue(value) {
  if (value == null) return '—';
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value.join(', ');
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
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

const hasUpstreamConnection = computed(() => Boolean(sourceNodeItem.value));

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const pipelineMetadata = computed(
  () => outputResponseData.value?.pipeline_metadata
    ?? outputResponseData.value?.pipelineMetadata
    ?? null,
);

const pipelineFileUrl = computed(
  () => outputResponseData.value?.pipeline_file_url
    ?? outputResponseData.value?.file_url
    ?? null,
);

const hasRunResult = computed(
  () => pipelineMetadata.value?.status === 'complete',
);

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const statusColor = computed(() => {
  const status = pipelineMetadata.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const metadataColumns = METADATA_COLUMNS;

const metadataRows = computed(() => {
  const meta = pipelineMetadata.value;
  if (!meta || typeof meta !== 'object') return [];
  return Object.entries(meta).map(([key, value]) => ({
    key,
    value: stringifyValue(value),
  }));
});

const canRun = computed(() => hasUpstreamConnection.value);

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  exportName.value = String(
    fd.export_name ?? fd.exportName ?? fd.pipeline_name ?? fd.pipelineName ?? '',
  );
  trainNodeItemId.value = normalizeNumber(
    fd.train_node_item_id
      ?? fd.trainNodeItemId
      ?? fd.model_node_item_id
      ?? fd.modelNodeItemId,
  );
  modelFileId.value = normalizeNumber(fd.model_file_id ?? fd.modelFileId);
  preprocessorFileId.value = normalizeNumber(
    fd.preprocessor_file_id ?? fd.preprocessorFileId,
  );
  classificationThreshold.value = normalizeNumber(
    fd.classification_threshold
      ?? fd.classificationThreshold
      ?? fd.optimal_threshold
      ?? fd.optimalThreshold,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
  };

  if (exportName.value && exportName.value.trim()) {
    payload.export_name = exportName.value.trim();
  }
  if (trainNodeItemId.value != null) payload.train_node_item_id = trainNodeItemId.value;
  if (modelFileId.value != null) payload.model_file_id = modelFileId.value;
  if (preprocessorFileId.value != null) payload.preprocessor_file_id = preprocessorFileId.value;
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
    $q.notify({ type: 'warning', message: 'Connect a trained model source first' });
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
      $q.notify({ type: 'positive', message: 'Pipeline bundle exported' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No export result returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Export failed',
    });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.save-model-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.save-model-expansion-header {
  color: #e2e8f0;
}

.save-model-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.save-model-metadata-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

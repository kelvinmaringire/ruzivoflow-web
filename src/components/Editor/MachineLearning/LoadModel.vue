<template>
  <div class="editor-node-panel load-model-container">
    <q-banner
      dense
      rounded
      class="load-model-banner q-mb-md"
    >
      <template #avatar>
        <q-icon
          name="upload_file"
          color="primary"
        />
      </template>
      <div class="text-body2">
        Import a pipeline bundle (`.joblib`) and restore downstream-compatible
        `model_file_id`, `preprocessor_file_id`, and `train_config`.
      </div>
    </q-banner>

    <div class="column q-gutter-md q-mb-md">
      <q-input
        v-model.number="pipelineFileId"
        type="number"
        label="pipeline_file_id"
        dense
        filled
        dark
        clearable
        hint="Required on first run unless already persisted in node response."
      >
        <template #prepend>
          <q-icon name="description" />
        </template>
      </q-input>

      <div class="row justify-end">
        <q-btn
          color="primary"
          label="Load pipeline"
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
          <q-item-label caption>Label classes</q-item-label>
          <q-item-label>{{ labelClassesText }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Exported at</q-item-label>
          <q-item-label>{{ pipelineMetadata.exported_at ?? '—' }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-item v-if="pipelineFileUrl">
        <q-item-section>
          <q-item-label caption>Source pipeline file</q-item-label>
          <q-item-label>
            <a
              :href="pipelineFileUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="load-model-link"
            >
              Download selected bundle
            </a>
          </q-item-label>
        </q-item-section>
      </q-item>
      <q-item v-if="modelFileUrl || preprocessorFileUrl">
        <q-item-section>
          <q-item-label caption>Restored model file</q-item-label>
          <q-item-label>
            <a
              v-if="modelFileUrl"
              :href="modelFileUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="load-model-link"
            >
              model_file_id={{ modelFileIdOut }}
            </a>
            <span v-else>—</span>
          </q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Restored preprocessor</q-item-label>
          <q-item-label>
            <a
              v-if="preprocessorFileUrl"
              :href="preprocessorFileUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="load-model-link"
            >
              preprocessor_file_id={{ preprocessorFileIdOut }}
            </a>
            <span v-else>—</span>
          </q-item-label>
        </q-item-section>
      </q-item>
    </q-list>

    <q-table
      v-if="trainConfigRows.length"
      title="Restored train config"
      :rows="trainConfigRows"
      :columns="trainConfigColumns"
      row-key="key"
      dense
      flat
      bordered
      dark
      class="load-model-config-table q-mb-md"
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
        name="upload_file"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Enter a pipeline file id and click <strong>Load pipeline</strong>.
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'LoadModelNodePanel' });

const TRAIN_CONFIG_COLUMNS = [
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

const pipelineFileId = ref(null);
const running = ref(false);

function normalizeNumber(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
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

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const pipelineMetadata = computed(
  () => outputResponseData.value?.pipeline_metadata
    ?? outputResponseData.value?.pipelineMetadata
    ?? null,
);

const trainConfig = computed(
  () => outputResponseData.value?.train_config
    ?? outputResponseData.value?.trainConfig
    ?? null,
);

const pipelineFileIdOut = computed(
  () => outputResponseData.value?.pipeline_file_id
    ?? outputResponseData.value?.file_id
    ?? null,
);

const modelFileIdOut = computed(
  () => outputResponseData.value?.model_file_id ?? null,
);

const preprocessorFileIdOut = computed(
  () => outputResponseData.value?.preprocessor_file_id ?? null,
);

const pipelineFileUrl = computed(
  () => outputResponseData.value?.pipeline_file_url
    ?? outputResponseData.value?.file_url
    ?? null,
);

const modelFileUrl = computed(
  () => outputResponseData.value?.model_file_url ?? null,
);

const preprocessorFileUrl = computed(
  () => outputResponseData.value?.preprocessor_file_url ?? null,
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

const trainConfigColumns = TRAIN_CONFIG_COLUMNS;

const labelClassesText = computed(() => {
  const classes = pipelineMetadata.value?.label_classes;
  if (!Array.isArray(classes) || !classes.length) return '—';
  return classes.join(', ');
});

const trainConfigRows = computed(() => {
  const cfg = trainConfig.value;
  if (!cfg || typeof cfg !== 'object') return [];
  return Object.entries(cfg).map(([key, value]) => ({
    key,
    value: stringifyValue(value),
  }));
});

const canRun = computed(() => Boolean(
  pipelineFileId.value != null || pipelineFileIdOut.value != null,
));

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  pipelineFileId.value = normalizeNumber(
    fd.pipeline_file_id ?? fd.pipelineFileId ?? fd.file_id ?? fd.fileId,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
  };
  const resolvedPipelineId = pipelineFileId.value ?? pipelineFileIdOut.value;
  if (resolvedPipelineId != null) payload.pipeline_file_id = resolvedPipelineId;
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
    $q.notify({ type: 'warning', message: 'Set pipeline_file_id before loading' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Pipeline loaded successfully' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No load result returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Load pipeline failed',
    });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.load-model-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.load-model-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.load-model-config-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

<template>
  <div class="editor-node-panel load-pipeline-container">
    <q-banner
      dense
      rounded
      class="load-pipeline-banner q-mb-md"
    >
      <template #avatar>
        <q-icon
          name="download"
          color="primary"
        />
      </template>
      <div class="text-body2">
        Import a pipeline export (.rfw.json, .json, .ipynb, .py, or .zip) and
        reconstruct graph, parameters, and optional workflow nodes.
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
        hint="Wagtail document id of the uploaded pipeline bundle."
      >
        <template #prepend>
          <q-icon name="description" />
        </template>
      </q-input>

      <div class="row q-col-gutter-sm">
        <div class="col-12 col-sm-6">
          <q-toggle
            v-model="reconstructWorkflow"
            label="Reconstruct workflow (materialize nodes)"
            color="primary"
            dark
          />
        </div>
        <div class="col-12 col-sm-6">
          <q-toggle
            v-model="clearExisting"
            label="Clear existing nodes first"
            color="warning"
            dark
            :disable="!reconstructWorkflow"
          />
        </div>
      </div>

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
      v-if="pipelinePayload"
      dense
      bordered
      separator
      dark
      class="rounded-borders q-mb-md"
    >
      <q-item>
        <q-item-section>
          <q-item-label class="text-weight-bold">
            Pipeline import summary
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-badge :color="statusColor">
            {{ statusText }}
          </q-badge>
        </q-item-section>
      </q-item>
      <q-item>
        <q-item-section>
          <q-item-label caption>Pipeline id</q-item-label>
          <q-item-label>{{ pipelinePayload.id ?? '—' }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Name</q-item-label>
          <q-item-label>{{ pipelinePayload.name ?? '—' }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Source format</q-item-label>
          <q-item-label>{{ sourceFormatLabel }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-item>
        <q-item-section>
          <q-item-label caption>Nodes</q-item-label>
          <q-item-label>{{ graphStats.nodes }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Edges</q-item-label>
          <q-item-label>{{ graphStats.edges }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Execution steps</q-item-label>
          <q-item-label>{{ executionOrder.length }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-item v-if="hasReconstruction">
        <q-item-section>
          <q-item-label caption>Nodes created</q-item-label>
          <q-item-label>{{ createdNodeCount }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Connections created</q-item-label>
          <q-item-label>{{ createdConnectionCount }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Skipped</q-item-label>
          <q-item-label>{{ skippedNodeCount }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-item v-if="pipelineFileUrl">
        <q-item-section>
          <q-item-label caption>Source file</q-item-label>
          <q-item-label>
            <a
              :href="pipelineFileUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="load-pipeline-link"
            >
              Download source bundle
            </a>
          </q-item-label>
        </q-item-section>
      </q-item>
    </q-list>

    <q-table
      v-if="skippedRows.length"
      title="Skipped nodes"
      :rows="skippedRows"
      :columns="skippedColumns"
      row-key="id"
      dense
      flat
      bordered
      dark
      class="load-pipeline-skipped-table q-mb-md"
      :pagination="{ rowsPerPage: 8 }"
    />

    <q-expansion-item
      v-if="generatedCode"
      dense
      dark
      icon="code"
      label="Generated Python code"
      class="q-mb-md"
    >
      <div class="load-pipeline-code-block">
        <pre>{{ generatedCode }}</pre>
      </div>
    </q-expansion-item>

    <q-expansion-item
      v-if="executionOrder.length"
      dense
      dark
      icon="route"
      label="Execution order"
      class="q-mb-md"
    >
      <div class="load-pipeline-order-block">
        <ol>
          <li
            v-for="nodeId in executionOrder"
            :key="nodeId"
          >
            {{ nodeId }}
          </li>
        </ol>
      </div>
    </q-expansion-item>

    <q-expansion-item
      v-if="parameterNodeKeys.length"
      dense
      dark
      icon="tune"
      label="Parameters by node"
      class="q-mb-md"
    >
      <q-list
        dense
        bordered
        separator
        dark
        class="rounded-borders"
      >
        <q-item
          v-for="nodeId in parameterNodeKeys"
          :key="nodeId"
        >
          <q-item-section>
            <q-item-label caption>{{ nodeId }}</q-item-label>
            <q-item-label class="text-caption">
              {{ stringifyValue(parameters[nodeId]) }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-expansion-item>

    <div
      v-if="responseMessage && !running"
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
        name="download"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Set <strong>pipeline_file_id</strong> and click <strong>Load pipeline</strong>.
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'LoadPipelineNodePanel' });

const SKIPPED_COLUMNS = [
  {
    name: 'id', label: 'Node id', field: 'id', align: 'left', sortable: true,
  },
  {
    name: 'type', label: 'Type', field: 'type', align: 'left', sortable: true,
  },
  {
    name: 'reason', label: 'Reason', field: 'reason', align: 'left', sortable: false,
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const pipelineFileId = ref(null);
const reconstructWorkflow = ref(true);
const clearExisting = ref(false);
const running = ref(false);

function normalizeNumber(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

function normalizeBool(value, fallback = true) {
  if (value == null) return fallback;
  if (value === true || value === false) return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

function stringifyValue(value) {
  if (value == null) return '—';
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

const pipelinePayload = computed(
  () => outputResponseData.value?.pipeline ?? null,
);

const parameters = computed(
  () => outputResponseData.value?.parameters ?? {},
);

const generatedCode = computed(
  () => outputResponseData.value?.generated_code ?? '',
);

const executionOrder = computed(
  () => outputResponseData.value?.execution_order ?? [],
);

const reconstruction = computed(
  () => outputResponseData.value?.reconstruction ?? null,
);

const pipelineFileIdOut = computed(
  () => outputResponseData.value?.pipeline_file_id
    ?? outputResponseData.value?.file_id
    ?? null,
);

const pipelineFileUrl = computed(
  () => outputResponseData.value?.pipeline_file_url
    ?? outputResponseData.value?.file_url
    ?? null,
);

const statusText = computed(
  () => outputResponseData.value?.status ?? 'not_executed',
);

const sourceFormatLabel = computed(() => {
  const fmt = outputResponseData.value?.source_format;
  if (!fmt) return '—';
  const labels = {
    zip: 'ZIP',
    ipynb: 'Notebook',
    python: 'Python',
    rfw_json: 'RFW JSON',
    json: 'JSON',
  };
  return labels[fmt] ?? fmt;
});

const hasRunResult = computed(
  () => statusText.value === 'complete',
);

const createdNodeCount = computed(
  () => outputResponseData.value?.created_node_count
    ?? reconstruction.value?.created_node_count
    ?? 0,
);

const createdConnectionCount = computed(
  () => outputResponseData.value?.created_connection_count
    ?? reconstruction.value?.created_connection_count
    ?? 0,
);

const hasReconstruction = computed(
  () => Boolean(reconstruction.value) || createdNodeCount.value > 0,
);

const skippedRows = computed(
  () => reconstruction.value?.skipped_nodes ?? [],
);

const skippedNodeCount = computed(() => skippedRows.value.length);

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const statusColor = computed(() => {
  const status = statusText.value;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  if (status === 'unavailable') return 'negative';
  return 'warning';
});

const graphStats = computed(() => {
  const graph = outputResponseData.value?.graph;
  return {
    nodes: Array.isArray(graph?.nodes) ? graph.nodes.length : 0,
    edges: Array.isArray(graph?.edges) ? graph.edges.length : 0,
  };
});

const parameterNodeKeys = computed(() => Object.keys(parameters.value || {}));

const skippedColumns = SKIPPED_COLUMNS;

const canRun = computed(() => Boolean(
  pipelineFileId.value != null || pipelineFileIdOut.value != null,
));

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  pipelineFileId.value = normalizeNumber(
    fd.pipeline_file_id ?? fd.pipelineFileId ?? fd.file_id ?? fd.fileId,
  );
  reconstructWorkflow.value = normalizeBool(
    fd.reconstruct_workflow ?? fd.reconstructWorkflow
      ?? fd.apply_to_workflow ?? fd.applyToWorkflow,
    true,
  );
  clearExisting.value = normalizeBool(
    fd.clear_existing ?? fd.clearExisting
      ?? fd.replace_workflow ?? fd.replaceWorkflow,
    false,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    reconstruct_workflow: reconstructWorkflow.value,
    clear_existing: clearExisting.value,
  };
  const resolvedId = pipelineFileId.value ?? pipelineFileIdOut.value;
  if (resolvedId != null) payload.pipeline_file_id = resolvedId;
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
    if (reconstructWorkflow.value && statusText.value === 'complete') {
      await Promise.all([
        editorStore.fetchNodeItems(),
        editorStore.fetchConnections(),
      ]);
    }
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

.load-pipeline-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.load-pipeline-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.load-pipeline-skipped-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

.load-pipeline-code-block {
  max-height: min(360px, 46vh);
  overflow: auto;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.45);
}

.load-pipeline-code-block pre {
  margin: 0;
  white-space: pre;
  font-size: 12px;
  line-height: 1.45;
}

.load-pipeline-order-block {
  padding: 8px 12px 12px;
}

.load-pipeline-order-block ol {
  margin: 0;
  padding-left: 20px;
}
</style>

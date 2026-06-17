<template>
  <div class="editor-node-panel save-pipeline-container">
    <q-banner
      dense
      rounded
      class="save-pipeline-banner q-mb-md"
    >
      <template #avatar>
        <q-icon
          name="account_tree"
          color="primary"
        />
      </template>
      <div class="text-body2">
        Export workflow graph, generated Python, notebook, requirements, and a
        zipped pipeline package for reuse outside Ruzivoflow.
      </div>
    </q-banner>

    <div class="column q-gutter-md q-mb-md">
      <div class="row q-col-gutter-sm">
        <div class="col-12 col-sm-4">
          <q-input
            v-model="pipelineId"
            label="pipeline_id (optional)"
            dense
            filled
            dark
            clearable
            hint="Defaults to workflow_<id>."
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model="pipelineName"
            label="pipeline_name (optional)"
            dense
            filled
            dark
            clearable
            hint="Defaults to workflow name."
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model="version"
            label="version"
            dense
            filled
            dark
            hint="Ruzivoflow export format version."
          />
        </div>
      </div>

      <div class="row q-col-gutter-sm">
        <div class="col-12 col-sm-8">
          <q-input
            v-model="exportName"
            label="export_name"
            dense
            filled
            dark
            hint="Base filename for exported artifacts."
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="executeExport"
            label="Persist downloadable files"
            color="primary"
            dark
          />
        </div>
      </div>

      <div class="row justify-end">
        <q-btn
          color="primary"
          :label="executeExport ? 'Export pipeline' : 'Generate preview'"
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
            Pipeline export summary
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
          <q-item-label caption>Format</q-item-label>
          <q-item-label>{{ pipelinePayload.format ?? '—' }}</q-item-label>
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
      <q-item>
        <q-item-section>
          <q-item-label caption>Requirements</q-item-label>
          <q-item-label>{{ requirementsText }}</q-item-label>
        </q-item-section>
      </q-item>
    </q-list>

    <q-table
      v-if="filesRows.length"
      title="Exported artifacts"
      :rows="filesRows"
      :columns="filesColumns"
      row-key="kind"
      dense
      flat
      bordered
      dark
      class="save-pipeline-files-table q-mb-md"
      :pagination="{ rowsPerPage: 10 }"
    >
      <template #body-cell-link="props">
        <q-td :props="props">
          <a
            v-if="props.row.url"
            :href="props.row.url"
            target="_blank"
            rel="noopener noreferrer"
            class="save-pipeline-link"
          >
            Download
          </a>
          <span v-else>—</span>
        </q-td>
      </template>
    </q-table>

    <q-expansion-item
      v-if="generatedCode"
      dense
      dark
      icon="code"
      label="Generated Python code"
      class="q-mb-md"
    >
      <div class="save-pipeline-code-block">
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
      <div class="save-pipeline-order-block">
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
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'SavePipelineNodePanel' });

const FILES_COLUMNS = [
  {
    name: 'kind', label: 'Artifact', field: 'kind', align: 'left', sortable: true,
  },
  {
    name: 'fileId', label: 'File ID', field: 'fileId', align: 'right', sortable: true,
  },
  {
    name: 'link', label: 'Link', field: 'link', align: 'left', sortable: false,
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const pipelineId = ref('');
const pipelineName = ref('');
const version = ref('1.0');
const exportName = ref('');
const executeExport = ref(true);
const running = ref(false);

function normalizeBool(value, fallback = true) {
  if (value == null) return fallback;
  if (value === true || value === false) return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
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

const generatedCode = computed(
  () => outputResponseData.value?.generated_code ?? '',
);

const executionOrder = computed(
  () => outputResponseData.value?.execution_order ?? [],
);

const requirements = computed(
  () => outputResponseData.value?.dependencies?.requirements ?? [],
);

const statusText = computed(
  () => outputResponseData.value?.status ?? 'not_executed',
);

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const statusColor = computed(() => {
  const status = statusText.value;
  if (status === 'complete') return 'positive';
  if (status === 'preview' || status === 'not_executed') return 'grey-7';
  return 'warning';
});

const graphStats = computed(() => {
  const graph = outputResponseData.value?.graph;
  return {
    nodes: Array.isArray(graph?.nodes) ? graph.nodes.length : 0,
    edges: Array.isArray(graph?.edges) ? graph.edges.length : 0,
  };
});

const requirementsText = computed(() => {
  if (!Array.isArray(requirements.value) || !requirements.value.length) return '—';
  return requirements.value.join(', ');
});

const filesColumns = FILES_COLUMNS;

const filesRows = computed(() => {
  const rd = outputResponseData.value || {};
  return [
    { kind: 'ZIP export', fileId: rd.pipeline_file_id ?? rd.file_id ?? null, url: rd.pipeline_file_url ?? rd.file_url ?? null },
    { kind: 'RFW JSON', fileId: rd.rfw_file_id ?? null, url: rd.rfw_file_url ?? null },
    { kind: 'Notebook (.ipynb)', fileId: rd.notebook_file_id ?? null, url: rd.notebook_file_url ?? null },
    { kind: 'Python (.py)', fileId: rd.python_file_id ?? null, url: rd.python_file_url ?? null },
    { kind: 'Requirements (.txt)', fileId: rd.requirements_file_id ?? null, url: rd.requirements_file_url ?? null },
  ].filter((row) => row.fileId || row.url);
});

const canRun = computed(() => Boolean(nodeItem.value?.id));

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  pipelineId.value = String(fd.pipeline_id ?? fd.id ?? '');
  pipelineName.value = String(fd.pipeline_name ?? fd.name ?? '');
  version.value = String(fd.version ?? '1.0');
  exportName.value = String(fd.export_name ?? fd.exportName ?? nodeItem.value?.html_id ?? '');
  executeExport.value = normalizeBool(
    fd.execute_export ?? fd.run_export ?? fd.export,
    true,
  );
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    version: version.value || '1.0',
    execute_export: executeExport.value,
  };

  if (pipelineId.value.trim()) payload.pipeline_id = pipelineId.value.trim();
  if (pipelineName.value.trim()) payload.pipeline_name = pipelineName.value.trim();
  if (exportName.value.trim()) payload.export_name = exportName.value.trim();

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
    $q.notify({ type: 'warning', message: 'Node context is not ready yet' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    if (statusText.value === 'complete') {
      $q.notify({ type: 'positive', message: 'Pipeline export completed' });
    } else if (statusText.value === 'preview') {
      $q.notify({ type: 'positive', message: 'Pipeline preview generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No export response returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Save pipeline failed',
    });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.save-pipeline-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.save-pipeline-link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.save-pipeline-files-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

.save-pipeline-code-block {
  max-height: min(360px, 46vh);
  overflow: auto;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.45);
}

.save-pipeline-code-block pre {
  margin: 0;
  white-space: pre;
  font-size: 12px;
  line-height: 1.45;
}

.save-pipeline-order-block {
  padding: 8px 12px 12px;
}

.save-pipeline-order-block ol {
  margin: 0;
  padding-left: 20px;
}
</style>

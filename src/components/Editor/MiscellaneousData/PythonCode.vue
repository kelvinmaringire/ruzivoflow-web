<template>
  <div class="python-code-container">
    <!-- Header with Node Status -->
    <div class="row items-center q-mb-md">
      <q-chip
        :color="statusColor"
        text-color="white"
        dense
        :icon="statusIcon"
      >
        {{ statusLabel }}
      </q-chip>
    </div>

    <!-- Input Data Viewer -->
    <div class="section-title q-mb-sm">Input Data Viewer</div>
    <div
      v-if="!hasUpstreamData"
      class="text-center q-pa-lg text-grey-5 bordered-section"
    >
      <q-icon name="link_off" size="2em" class="q-mb-sm" />
      <div class="text-body2">
        Connect this node to a data source (Read JSON, Read CSV, Read Excel, or Schema Editor).
      </div>
    </div>
    <template v-else>
      <PlotlyTablePreview
        v-if="hasInputTablePreview"
        class="q-mb-md"
        title="Input data"
        :response-data="sourceNodeItem?.response_data"
      />
      <div v-if="sourceNodeItem?.response_data?.stats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">Input Statistics</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ sourceNodeItem.response_data.stats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ sourceNodeItem.response_data.stats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="sourceNodeItem.response_data.stats.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column Names</q-item-label>
              <q-item-label class="text-caption">
                {{ sourceNodeItem.response_data.stats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>
    </template>

    <!-- LLM Prompt + Monaco Editor + Run -->
    <div class="section-title q-mb-sm">AI Code Assistant</div>
    <div class="llm-assistant bordered-section q-mb-md">
      <q-input
        ref="llmPromptRef"
        v-model="llmPrompt"
        filled
        dense
        autogrow
        type="textarea"
        label="Describe the Python code you want"
        placeholder="Example: clean @input_df, group by @region, and calculate monthly revenue."
        hint="Use @ references for dataframes, columns, or JSON keys."
        :input-style="{ minHeight: '56px', maxHeight: '110px' }"
      />
      <div v-if="dataReferenceTokens.length" class="reference-row q-mt-sm">
        <span class="text-caption text-grey-5">References:</span>
        <q-chip
          v-for="token in dataReferenceTokens"
          :key="token"
          dense
          clickable
          outline
          color="primary"
          text-color="primary"
          @click="insertPromptReference(token)"
        >
          {{ token }}
        </q-chip>
      </div>
      <div class="row items-center q-gutter-sm q-mt-sm">
        <q-btn
          color="secondary"
          label="Generate code"
          icon="auto_awesome"
          dense
          unelevated
          :disable="!llmPrompt.trim() || generating"
          :loading="generating"
          @click="handleGenerateCode"
        />
        <span class="text-caption text-grey-6">
          Uses Gemini · code reads <code>input_df</code> and assigns <code>output_df</code>
        </span>
      </div>
    </div>

    <!-- Monaco Editor + Run -->
    <div class="section-title q-mb-sm">Python Code</div>
    <div class="monaco-wrapper q-mb-md">
      <div ref="monacoContainerRef" class="monaco-editor-container" />
      <div
        v-if="monacoLoading"
        class="monaco-editor-loading flex flex-center text-grey-5 text-caption"
      >
        Loading editor…
      </div>
    </div>
    <div class="row items-center q-gutter-sm q-mb-md">
      <q-btn
        color="primary"
        label="Run"
        icon="play_arrow"
        :disable="!hasUpstreamData || running"
        @click="handleRun"
        dense
        unelevated
        :loading="running"
      />
      <q-btn
        flat
        dense
        label="Save Code"
        icon="save"
        @click="handleSaveCode"
      />
    </div>

    <!-- Output Data Viewer -->
    <div class="section-title q-mb-sm">Output Data Viewer</div>
    <div
      v-if="!hasOutputTablePreview && !running"
      class="text-center q-pa-md text-grey-6 bordered-section"
    >
      <q-icon name="output" size="2em" class="q-mb-sm" />
      <div class="text-body2">Run the code to see output.</div>
    </div>
    <template v-else-if="hasOutputTablePreview">
      <PlotlyTablePreview
        class="q-mb-md"
        title="Output data"
        :response-data="nodeItem?.response_data"
        :loading="running"
      />
      <div v-if="nodeItem.response_data.stats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">Output Statistics</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="nodeItem.response_data.stats.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column Names</q-item-label>
              <q-item-label class="text-caption">
                {{ nodeItem.response_data.stats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>
    </template>

    <!-- Execution Logs / Terminal -->
    <div class="section-title q-mb-sm">Execution Logs / Terminal</div>
    <div class="terminal-section bordered-section q-mb-md">
      <div class="terminal-header row items-center justify-between">
        <span class="text-caption text-grey-5">stdout / stderr</span>
        <q-btn flat dense size="sm" icon="clear_all" label="Clear" @click="clearLogs" />
      </div>
      <pre ref="logsPreRef" class="terminal-content">{{ executionLogs }}</pre>
    </div>

    <!-- Performance Stats -->
    <div class="section-title q-mb-sm">Performance Stats</div>
    <div
      v-if="nodeItem?.response_data?.execution_time_ms != null"
      class="performance-stats bordered-section"
    >
      <q-list dense dark>
        <q-item>
          <q-item-section avatar>
            <q-icon name="timer" color="primary" />
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Execution time</q-item-label>
            <q-item-label>{{ nodeItem.response_data.execution_time_ms }} ms</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </div>
    <div v-else class="text-grey-6 text-caption q-pa-sm bordered-section">
      Run the code to see performance metrics.
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, onMounted, onUnmounted, watch, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';
import { generatePythonCode } from './pythonCodeAi';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const monacoContainerRef = ref(null);
const llmPromptRef = ref(null);
const logsPreRef = ref(null);
const monacoLoading = ref(true);
let monacoEditor = null;
let monacoLoadCancelled = false;

const running = ref(false);
const generating = ref(false);
const executionLogs = ref('');
const nodeStatus = ref('idle'); // idle | running | success | error
const llmPrompt = ref('');

const DEFAULT_CODE = `# input_df is available from upstream data
# Use pandas / numpy to transform your data
import pandas as pd
import numpy as np

# Example: pass through or transform
output_df = input_df.copy()
`;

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

const hasUpstreamData = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  return rd && (hasTablePreviewData(rd) || (rd.stats && rd.stats.column_names?.length));
});

const hasInputTablePreview = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const hasOutputTablePreview = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const statusLabel = computed(() => {
  const map = {
    idle: 'Idle', running: 'Running', success: 'Success', error: 'Error',
  };
  return map[nodeStatus.value] || 'Idle';
});

const statusIcon = computed(() => {
  const map = {
    idle: 'schedule', running: 'sync', success: 'check_circle', error: 'error',
  };
  return map[nodeStatus.value] || 'schedule';
});

const statusColor = computed(() => {
  const map = {
    idle: 'grey-7', running: 'primary', success: 'positive', error: 'negative',
  };
  return map[nodeStatus.value] || 'grey-7';
});

function collectJsonKeys(responseData) {
  const keys = new Set();
  const ignoredKeys = new Set([
    'html_table',
    'stats',
    'stdout',
    'stderr',
    'error',
    'status',
    'execution_log',
    'execution_time_ms',
  ]);
  const candidates = [
    responseData.json_data,
    responseData.data,
    responseData.records,
    responseData.rows,
    responseData.sample,
    responseData.preview,
    responseData,
  ];

  function addKeys(value, depth = 0) {
    if (!value || depth > 1) return;

    if (Array.isArray(value)) {
      value.slice(0, 3).forEach((item) => addKeys(item, depth));
      return;
    }

    if (typeof value !== 'object') return;

    Object.keys(value).forEach((key) => {
      if (ignoredKeys.has(key)) return;
      keys.add(key);
      addKeys(value[key], depth + 1);
    });
  }

  candidates.forEach((candidate) => addKeys(candidate));
  return Array.from(keys).slice(0, 12);
}

const dataReferenceTokens = computed(() => {
  const tokens = new Set(['@input_df', '@output_df']);
  const responseData = sourceNodeItem.value?.response_data || {};
  const columnNames = responseData.stats?.column_names || [];

  columnNames.forEach((columnName) => {
    if (columnName != null && columnName !== '') {
      tokens.add(`@${String(columnName)}`);
    }
  });

  collectJsonKeys(responseData).forEach((key) => tokens.add(`@${key}`));

  return Array.from(tokens).slice(0, 18);
});

function scrollLogsToBottom() {
  if (logsPreRef.value) {
    logsPreRef.value.scrollTop = logsPreRef.value.scrollHeight;
  }
}

function appendLog(text, isError = false) {
  const prefix = isError ? '[stderr] ' : '';
  executionLogs.value += (executionLogs.value ? '\n' : '') + prefix + text;
  nextTick(scrollLogsToBottom);
}

function clearLogs() {
  executionLogs.value = '';
}

function getPromptTextareaElement() {
  return llmPromptRef.value?.getNativeElement?.()
    || llmPromptRef.value?.$el?.querySelector('textarea, input')
    || null;
}

function insertPromptReference(token) {
  const textarea = getPromptTextareaElement();
  const prefix = llmPrompt.value && !/\s$/.test(llmPrompt.value) ? ' ' : '';
  const reference = `${prefix}${token}`;

  if (!textarea) {
    llmPrompt.value += reference;
    return;
  }

  const start = textarea.selectionStart ?? llmPrompt.value.length;
  const end = textarea.selectionEnd ?? start;
  llmPrompt.value = `${llmPrompt.value.slice(0, start)}${reference}${llmPrompt.value.slice(end)}`;

  nextTick(() => {
    textarea.focus();
    const cursorPosition = start + reference.length;
    textarea.setSelectionRange(cursorPosition, cursorPosition);
  });
}

function getCode() {
  return monacoEditor ? monacoEditor.getValue() : (nodeItem.value?.formData?.code || DEFAULT_CODE);
}

function setCode(code) {
  if (monacoEditor) {
    monacoEditor.setValue(code);
  } else if (nodeItem.value) {
    nodeItem.value.formData = {
      ...(nodeItem.value.formData || {}),
      code,
    };
  }
}

function buildAiContext() {
  const stats = sourceNodeItem.value?.response_data?.stats || {};
  return {
    rows: stats.rows,
    columns: stats.columns,
    columnNames: stats.column_names || [],
  };
}

async function handleGenerateCode() {
  if (!llmPrompt.value.trim() || generating.value) return;

  generating.value = true;
  try {
    const code = await generatePythonCode({
      userPrompt: llmPrompt.value,
      context: buildAiContext(),
    });
    setCode(code);
    if (nodeItem.value) {
      nodeItem.value.formData = {
        ...(nodeItem.value.formData || {}),
        node_item_id: nodeItem.value.id,
        code,
        llm_prompt: llmPrompt.value,
      };
      await editorStore.editNodeItemFormData(nodeItem.value);
    }
    $q.notify({ type: 'positive', message: 'Code generated — review and Run when ready' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: err.message || 'Failed to generate code',
    });
  } finally {
    generating.value = false;
  }
}

function handleSaveCode() {
  if (!nodeItem.value) return;
  const code = getCode();
  nodeItem.value.formData = {
    ...(nodeItem.value.formData || {}),
    node_item_id: nodeItem.value.id,
    code,
    llm_prompt: llmPrompt.value,
  };
  editorStore.editNodeItemFormData(nodeItem.value)
    .then(() => $q.notify({ type: 'positive', message: 'Code saved' }))
    .catch(() => $q.notify({ type: 'negative', message: 'Failed to save code' }));
}

async function handleRun() {
  if (!nodeItem.value || !sourceNodeItem.value || running.value) return;

  running.value = true;
  nodeStatus.value = 'running';
  clearLogs();
  const startTime = performance.now();

  const code = getCode();
  const inputData = sourceNodeItem.value.response_data || {};

  try {
    nodeItem.value.formData = {
      ...(nodeItem.value.formData || {}),
      node_item_id: nodeItem.value.id,
      code,
      llm_prompt: llmPrompt.value,
      input_data: inputData,
    };
    await editorStore.editNodeItemFormData(nodeItem.value);

    const rd = nodeItem.value.response_data || {};
    if (rd.stdout) appendLog(rd.stdout, false);
    if (rd.stderr) appendLog(rd.stderr, true);
    if (rd.error) appendLog(rd.error, true);
    nodeStatus.value = rd.status || 'success';
    if (rd.execution_log) executionLogs.value = rd.execution_log;
  } catch (err) {
    const elapsed = Math.round(performance.now() - startTime);
    nodeStatus.value = 'error';
    const errMsg = err.response?.data?.detail || err.message || 'Execution failed';
    appendLog(errMsg, true);
    nodeItem.value.response_data = {
      ...(nodeItem.value.response_data || {}),
      execution_log: executionLogs.value,
      execution_time_ms: elapsed,
      status: 'error',
    };
    $q.notify({ type: 'negative', message: 'Failed to run Python code' });
  } finally {
    running.value = false;
  }
}

onMounted(async () => {
  if (!monacoContainerRef.value) return;

  const initialCode = nodeItem.value?.formData?.code || DEFAULT_CODE;
  llmPrompt.value = nodeItem.value?.formData?.llm_prompt || '';

  try {
    const monaco = await import('monaco-editor');
    if (monacoLoadCancelled || !monacoContainerRef.value) return;

    monacoEditor = monaco.editor.create(monacoContainerRef.value, {
      value: initialCode,
      language: 'python',
      theme: 'vs-dark',
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 14,
      scrollBeyondLastLine: false,
    });
  } catch {
    if (!monacoLoadCancelled) {
      $q.notify({ type: 'negative', message: 'Failed to load code editor' });
    }
  } finally {
    if (!monacoLoadCancelled) {
      monacoLoading.value = false;
    }
  }
});

onUnmounted(() => {
  monacoLoadCancelled = true;
  if (monacoEditor) {
    monacoEditor.dispose();
    monacoEditor = null;
  }
});

watch(
  () => nodeItem.value?.formData?.code,
  (code) => {
    if (!monacoEditor || code == null) return;
    if (code !== monacoEditor.getValue()) {
      monacoEditor.setValue(code);
    }
  },
);

watch(
  () => nodeItem.value?.formData?.llm_prompt,
  (prompt) => {
    if (prompt != null && prompt !== llmPrompt.value) {
      llmPrompt.value = prompt;
    }
  },
  { immediate: true },
);

watch(
  () => nodeItem.value?.response_data?.status,
  (status) => {
    if (status && status !== nodeStatus.value) {
      nodeStatus.value = status;
    }
  },
  { immediate: true },
);

watch(
  () => nodeItem.value?.response_data?.execution_log,
  (log) => {
    if (log != null) {
      executionLogs.value = log;
    }
  },
  { immediate: true },
);
</script>

<style scoped>
.python-code-container {
  padding: 8px;
  max-height: 80vh;
  overflow-y: auto;
}

.section-title {
  font-weight: 600;
  font-size: 0.9rem;
  color: #b0bec5;
}

.bordered-section {
  border: 1px solid #455a64;
  border-radius: 4px;
  background-color: #1e272e;
}

.monaco-wrapper {
  position: relative;
  border: 1px solid #455a64;
  border-radius: 4px;
  overflow: hidden;
}

.llm-assistant {
  padding: 8px;
}

.llm-assistant code {
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 0.85em;
  color: #90caf9;
}

.reference-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  max-height: 64px;
  overflow-y: auto;
  overflow-x: hidden;
}

.reference-row :deep(.q-chip) {
  margin: 0;
}

.monaco-editor-container {
  min-height: 200px;
  height: 250px;
}

.monaco-editor-loading {
  position: absolute;
  inset: 0;
  z-index: 1;
  background-color: #1e272e;
}

.table-container {
  overflow-x: auto;
  max-width: 100%;
  background-color: #273238;
  color: white;
  border-radius: 4px;
}

.table-container :deep(table) {
  width: 100%;
  border-collapse: collapse;
  background-color: #273238;
  color: white;
}

.table-container :deep(th),
.table-container :deep(td) {
  padding: 8px 12px;
  border: 1px solid #465a65;
}

.table-container :deep(thead) {
  background-color: #36474f;
  color: white;
}

.table-container :deep(tr:nth-child(even)) {
  background-color: #2e3a41;
}

.stats-container {
  margin-top: 4px;
}

.terminal-section {
  background-color: #1a1a2e;
}

.terminal-header {
  padding: 4px 8px;
  border-bottom: 1px solid #455a64;
}

.terminal-content {
  margin: 0;
  padding: 12px;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 12px;
  color: #a5d6ff;
  max-height: 180px;
  overflow-y: auto;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

.performance-stats {
  padding: 4px;
}
</style>

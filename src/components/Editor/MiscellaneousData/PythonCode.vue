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
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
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

    <!-- AI Code Assistant -->
    <section class="q-mb-md">
      <div class="ai-code-assistant-card">
        <header class="ai-code-assistant-card__header row items-center">
          <q-icon name="auto_awesome" color="primary" size="20px" class="q-mr-sm" />
          <span class="ai-code-assistant-card__title">AI Code Assistant</span>
        </header>

        <q-banner
          dense
          rounded
          class="ai-code-assistant-card__summary bg-blue-grey-10 text-grey-3"
        >
          Server-side AI · your code reads the input table and writes the output table.
          Use @ references for dataframes and columns.
        </q-banner>

        <div class="ai-code-assistant-card__body">
          <div
            class="ai-prompt-shell"
            :class="{ 'ai-prompt-shell--focused': llmPromptFocused }"
          >
            <div
              class="ai-prompt-input-wrap"
              :class="{ 'ai-prompt-input-wrap--empty': !llmPrompt }"
            >
              <div
                ref="llmPromptHighlightRef"
                class="ai-prompt-input-highlight"
                aria-hidden="true"
                v-html="highlightedLlmPrompt"
              />
              <textarea
                ref="llmPromptRef"
                v-model="llmPrompt"
                class="ai-prompt-input"
                rows="4"
                :placeholder="llmPromptPlaceholder"
                spellcheck="false"
                @focus="llmPromptFocused = true"
                @blur="llmPromptFocused = false"
                @input="autoResizeLlmPrompt"
                @scroll="syncPromptHighlightScroll"
              />
            </div>

            <div v-if="dataReferenceTokens.length" class="ai-code-assistant__references">
              <span class="ai-code-assistant__references-label">References</span>
              <div class="ai-code-assistant__reference-chips">
                <q-chip
                  v-for="token in dataReferenceTokens"
                  :key="token"
                  dense
                  clickable
                  class="ai-code-assistant__reference-chip"
                  @click="insertPromptReference(token)"
                >
                  {{ token }}
                </q-chip>
              </div>
            </div>

            <div class="ai-prompt-toolbar">
              <span class="ai-prompt-hint">Describe the Python code you want</span>
              <q-space />
              <q-btn
                unelevated
                dense
                no-caps
                icon="auto_awesome"
                label="Generate code"
                class="ai-code-assistant__generate"
                :class="{
                  'ai-code-assistant__generate--active': !!llmPrompt.trim() && !generating,
                }"
                :disable="!llmPrompt.trim() || generating"
                :loading="generating"
                @click="handleGenerateCode"
              />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Python Code (Jupyter-style cell) -->
    <section class="q-mb-md">
      <div
        class="jupyter-cell"
        :class="{
          'jupyter-cell--running': running,
          'jupyter-cell--focused': monacoFocused,
        }"
      >
        <header class="jupyter-cell__toolbar">
          <div class="jupyter-cell__toolbar-left">
            <span class="jupyter-cell__brand" aria-hidden="true">
              <span class="jupyter-cell__brand-orbit jupyter-cell__brand-orbit--outer" />
              <span class="jupyter-cell__brand-orbit jupyter-cell__brand-orbit--inner" />
            </span>
            <span class="jupyter-cell__kernel-label">Python 3</span>
            <span class="jupyter-cell__cell-badge">Code</span>
          </div>
          <div class="jupyter-cell__toolbar-right">
            <q-btn
              unelevated
              dense
              no-caps
              icon="play_arrow"
              label="Apply"
              class="jupyter-cell__run-btn"
              :class="{ 'jupyter-cell__run-btn--active': hasUpstreamData && !running }"
              :disable="!hasUpstreamData || running"
              :loading="running"
              @click="handleRun"
            />
          </div>
        </header>

        <div class="jupyter-cell__body">
          <div class="jupyter-cell__editor-shell">
            <div ref="monacoContainerRef" class="monaco-editor-container" />
            <div
              v-if="monacoLoading"
              class="monaco-editor-loading flex flex-center text-grey-5 text-caption"
            >
              Loading editor…
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Output Data Viewer -->
    <div class="section-title q-mb-sm">Output Data Viewer</div>
    <div
      v-if="!hasOutputTablePreview && !running"
      class="text-center q-pa-md text-grey-6 bordered-section"
    >
      <q-icon name="output" size="2em" class="q-mb-sm" />
      <div class="text-body2">Apply the code to see output.</div>
    </div>
    <template v-else-if="hasOutputTablePreview">
      <PlotlyTablePreview
        class="q-mb-md"
        title="Output data"
        :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="running"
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
      Apply the code to see performance metrics.
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, onMounted, onUnmounted, watch, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';
import { generatePythonCode } from './utils/pythonCodeAi';

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const monacoContainerRef = ref(null);
const llmPromptRef = ref(null);
const llmPromptHighlightRef = ref(null);
const logsPreRef = ref(null);
const monacoLoading = ref(true);
let monacoEditor = null;
let monacoLoadCancelled = false;

const running = ref(false);
const generating = ref(false);
const llmPromptFocused = ref(false);
const monacoFocused = ref(false);
const executionLogs = ref('');
const nodeStatus = ref('idle'); // idle | running | success | error
const llmPrompt = ref('');

const llmPromptPlaceholder = 'Example: clean @input_df, group by @region, '
  + 'and calculate monthly revenue.';

const DEFAULT_CODE = `# The input table is available as input_df
# Use pandas / numpy to transform your data
import pandas as pd
import numpy as np

# Example: pass through or transform
output_df = input_df.copy()
`;

const STATUS_META = {
  idle: { label: 'Idle', icon: 'schedule', color: 'grey-7' },
  running: { label: 'Running', icon: 'sync', color: 'primary' },
  success: { label: 'Success', icon: 'check_circle', color: 'positive' },
  error: { label: 'Error', icon: 'error', color: 'negative' },
};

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

const statusLabel = computed(() => STATUS_META[nodeStatus.value]?.label || STATUS_META.idle.label);
const statusIcon = computed(() => STATUS_META[nodeStatus.value]?.icon || STATUS_META.idle.icon);
const statusColor = computed(() => STATUS_META[nodeStatus.value]?.color || STATUS_META.idle.color);

const dataReferenceTokens = computed(() => {
  const tokens = ['@input_df', '@output_df'];
  const columnNames = sourceNodeItem.value?.response_data?.stats?.column_names || [];

  columnNames.forEach((columnName) => {
    if (columnName != null && columnName !== '') {
      tokens.push(`@${String(columnName)}`);
    }
  });

  return tokens.slice(0, 18);
});

const PROMPT_REFERENCE_PATTERN = /@([A-Za-z_][\w]*)/g;

const highlightedLlmPrompt = computed(() => {
  const text = llmPrompt.value || '';
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const withRefs = escaped.replace(
    PROMPT_REFERENCE_PATTERN,
    '<span class="ai-prompt-ref">@$1</span>',
  );

  const withTrailingNewline = withRefs.endsWith('\n') ? `${withRefs}\n` : withRefs;

  return DOMPurify.sanitize(withTrailingNewline, {
    ALLOWED_TAGS: ['span'],
    ALLOWED_ATTR: ['class'],
  });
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
  return llmPromptRef.value;
}

function syncPromptHighlightScroll() {
  const textarea = getPromptTextareaElement();
  const highlight = llmPromptHighlightRef.value;
  if (!textarea || !highlight) return;
  highlight.scrollTop = textarea.scrollTop;
  highlight.scrollLeft = textarea.scrollLeft;
}

function autoResizeLlmPrompt() {
  const el = getPromptTextareaElement();
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  nextTick(syncPromptHighlightScroll);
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
    autoResizeLlmPrompt();
  });
}

function getCode() {
  if (monacoEditor) return monacoEditor.getValue();
  return nodeItem.value?.formData?.code || DEFAULT_CODE;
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

function buildNodeFormData(overrides = {}) {
  return {
    ...(nodeItem.value?.formData || {}),
    node_item_id: nodeItem.value.id,
    code: getCode(),
    llm_prompt: llmPrompt.value,
    ...overrides,
  };
}

async function handleGenerateCode() {
  if (!llmPrompt.value.trim() || generating.value) return;

  generating.value = true;
  try {
    const code = await generatePythonCode({
      nodeItemId: nodeItem.value?.id,
      userPrompt: llmPrompt.value,
      context: buildAiContext(),
    });
    setCode(code);
    if (nodeItem.value) {
      nodeItem.value.formData = buildNodeFormData({ code });
      await editorStore.editNodeItemFormData(nodeItem.value);
    }
    $q.notify({ type: 'positive', message: 'Code generated — review and Apply when ready' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: err.message || 'Failed to generate code',
    });
  } finally {
    generating.value = false;
  }
}

async function handleRun() {
  running.value = true;
  nodeStatus.value = 'running';
  clearLogs();
  const startTime = performance.now();

  const code = getCode();
  const inputData = sourceNodeItem.value.response_data || {};

  try {
    nodeItem.value.formData = buildNodeFormData({
      code,
      input_data: inputData,
    });
    await editorStore.editNodeItemFormData(nodeItem.value);

    nodeStatus.value = nodeItem.value.response_data?.status || 'success';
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

  try {
    const monaco = await import('monaco-editor');
    if (monacoLoadCancelled || !monacoContainerRef.value) return;

    monaco.editor.defineTheme('jupyter-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'keyword', foreground: '569CD6' },
        { token: 'number', foreground: 'B5CEA8' },
      ],
      colors: {
        'editor.background': '#111111',
        'editor.lineHighlightBackground': '#1a1a1a',
        'editorGutter.background': '#0d0d0d',
        'editorLineNumber.foreground': '#5c5c5c',
        'editorLineNumber.activeForeground': '#f37626',
        'editorCursor.foreground': '#f37626',
        'editor.selectionBackground': '#264f78',
        'editor.inactiveSelectionBackground': '#264f7855',
      },
    });

    monacoEditor = monaco.editor.create(monacoContainerRef.value, {
      value: initialCode,
      language: 'python',
      theme: 'jupyter-dark',
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 13,
      fontFamily: "'Consolas', 'Menlo', 'DejaVu Sans Mono', monospace",
      lineHeight: 20,
      padding: { top: 10, bottom: 10 },
      scrollBeyondLastLine: false,
      renderLineHighlight: 'line',
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      glyphMargin: false,
      folding: true,
    });

    monacoEditor.onDidFocusEditorText(() => {
      monacoFocused.value = true;
    });
    monacoEditor.onDidBlurEditorText(() => {
      monacoFocused.value = false;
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

  nextTick(autoResizeLlmPrompt);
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
      nextTick(autoResizeLlmPrompt);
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

function buildFormPayload() {
  return buildNodeFormData();
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    setCode(DEFAULT_CODE);
    llmPrompt.value = '';
    nextTick(autoResizeLlmPrompt);
  },
  buildFormPayload,
  isBusy: running,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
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

.ai-code-assistant-card {
  border-radius: 16px;
  border: 1px solid rgba(147, 197, 253, 0.22);
  background: linear-gradient(165deg, rgba(15, 23, 42, 0.98) 0%, rgba(15, 23, 42, 0.92) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.05),
    0 8px 28px rgba(2, 6, 23, 0.2);
  overflow: hidden;
}

.ai-code-assistant-card__header {
  padding: 10px 12px 6px;
  background: rgba(2, 6, 23, 0.2);
  border-bottom: 1px solid rgba(148, 163, 184, 0.12);
}

.ai-code-assistant-card__title {
  color: #e5e7eb;
  font-weight: 700;
  font-size: 0.95rem;
  letter-spacing: 0.02em;
}

.ai-code-assistant-card__summary {
  margin: 8px 12px 0;
  font-size: 13px;
  line-height: 1.45;
}

.ai-code-assistant-card__body {
  padding: 10px 12px 12px;
}

.ai-prompt-shell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
  padding: 10px 10px 8px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.92) 0%, rgba(2, 6, 23, 0.78) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.04),
    0 8px 24px rgba(2, 6, 23, 0.28);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.ai-prompt-shell--focused {
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.05),
    0 0 0 3px rgba(56, 189, 248, 0.12),
    0 10px 28px rgba(2, 6, 23, 0.35);
}

.ai-prompt-input-wrap {
  position: relative;
  width: 100%;
  min-height: 88px;
}

.ai-prompt-input-highlight,
.ai-prompt-input {
  margin: 0;
  border: none;
  width: 100%;
  box-sizing: border-box;
  font-size: 13px;
  line-height: 1.45;
  font-family: Inter, Helvetica, sans-serif;
  padding: 2px 4px 0;
  white-space: pre-wrap;
  word-wrap: break-word;
  overflow-wrap: break-word;
}

.ai-prompt-input-highlight {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  color: #e2e8f0;
  z-index: 0;

  :deep(.ai-prompt-ref) {
    color: #7dd3fc;
  }
}

.ai-prompt-input {
  position: relative;
  display: block;
  z-index: 1;
  min-height: 88px;
  max-height: 160px;
  resize: none;
  outline: none;
  background: transparent;
  color: transparent;
  caret-color: #e2e8f0;
  overflow-y: auto;
  -webkit-text-fill-color: transparent;
}

.ai-prompt-input-wrap--empty .ai-prompt-input::placeholder {
  color: rgba(148, 163, 184, 0.78);
  -webkit-text-fill-color: rgba(148, 163, 184, 0.78);
}

.ai-prompt-input::selection {
  background: rgba(56, 189, 248, 0.35);
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.ai-code-assistant__references {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ai-code-assistant__references-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(148, 163, 184, 0.75);
}

.ai-code-assistant__reference-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 64px;
  overflow-y: auto;
}

.ai-code-assistant__reference-chip {
  margin: 0;
  background: rgba(2, 6, 23, 0.55) !important;
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #7dd3fc !important;
  font-size: 11px;
  transition: background 0.15s ease, border-color 0.15s ease;

  &:hover {
    background: rgba(56, 189, 248, 0.12) !important;
    border-color: rgba(56, 189, 248, 0.55);
  }
}

.ai-prompt-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 2px;
}

.ai-prompt-hint {
  font-size: 11px;
  color: rgba(148, 163, 184, 0.75);
  white-space: nowrap;
  user-select: none;
}

.ai-code-assistant__generate {
  min-height: 30px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(51, 65, 85, 0.85) !important;
  color: rgba(148, 163, 184, 0.65) !important;
  border: 1px solid rgba(148, 163, 184, 0.2);
  transition:
    background 0.15s ease,
    color 0.15s ease,
    transform 0.15s ease,
    border-color 0.15s ease;
}

.ai-code-assistant__generate--active {
  background: linear-gradient(180deg, #0ea5e9 0%, #0284c7 100%) !important;
  color: #f8fafc !important;
  border-color: rgba(125, 211, 252, 0.42);

  &:hover {
    transform: translateY(-1px);
  }
}

.jupyter-cell {
  border-radius: 6px;
  border: 1px solid rgba(120, 120, 120, 0.35);
  background: #1a1a1a;
  box-shadow:
    inset 3px 0 0 rgba(120, 120, 120, 0.45),
    0 2px 10px rgba(0, 0, 0, 0.22);
  overflow: hidden;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.jupyter-cell--focused {
  border-color: rgba(48, 113, 179, 0.75);
  box-shadow:
    inset 3px 0 0 #3071b3,
    0 0 0 1px rgba(48, 113, 179, 0.25),
    0 4px 16px rgba(0, 0, 0, 0.28);
}

.jupyter-cell--running {
  border-color: rgba(243, 118, 38, 0.55);
  box-shadow:
    inset 3px 0 0 #f37626,
    0 0 0 1px rgba(243, 118, 38, 0.18);
}

.jupyter-cell__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 34px;
  padding: 4px 8px 4px 10px;
  background: linear-gradient(180deg, #2b2b2b 0%, #242424 100%);
  border-bottom: 1px solid rgba(120, 120, 120, 0.28);
}

.jupyter-cell__toolbar-left,
.jupyter-cell__toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.jupyter-cell__brand {
  position: relative;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.jupyter-cell__brand-orbit {
  position: absolute;
  border-radius: 50%;
  border: 2px solid transparent;
}

.jupyter-cell__brand-orbit--outer {
  inset: 0;
  border-top-color: #f37626;
  border-right-color: #f37626;
  transform: rotate(-35deg);
}

.jupyter-cell__brand-orbit--inner {
  inset: 3px;
  border-bottom-color: #9e9e9e;
  border-left-color: #9e9e9e;
  transform: rotate(-35deg);
}

.jupyter-cell__kernel-label {
  font-size: 12px;
  font-weight: 600;
  color: #e8e8e8;
  letter-spacing: 0.01em;
}

.jupyter-cell__cell-badge {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(232, 232, 232, 0.72);
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid rgba(120, 120, 120, 0.35);
  background: rgba(0, 0, 0, 0.22);
}

.jupyter-cell__run-btn {
  min-height: 28px;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(60, 60, 60, 0.9) !important;
  color: rgba(200, 200, 200, 0.65) !important;
  border: 1px solid rgba(120, 120, 120, 0.35);
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.jupyter-cell__run-btn--active {
  background: linear-gradient(180deg, #f37626 0%, #d85f12 100%) !important;
  color: #fff !important;
  border-color: rgba(255, 180, 120, 0.45);

  &:hover {
    background: linear-gradient(180deg, #ff8a3d 0%, #f37626 100%) !important;
  }
}

.jupyter-cell__body {
  min-height: 220px;
  background: #111111;
}

.jupyter-cell__editor-shell {
  position: relative;
  height: 260px;
}

.monaco-editor-container {
  height: 100%;
}

.monaco-editor-loading {
  position: absolute;
  inset: 0;
  z-index: 1;
  background-color: #111111;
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

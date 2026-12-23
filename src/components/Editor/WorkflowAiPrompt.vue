<template>
  <q-card flat class="workflow-ai-card">
    <q-card-section class="workflow-ai-card__body q-py-xs q-px-none">
      <div
        class="ai-prompt-shell"
        :class="{
          'ai-prompt-shell--focused': focused && !aiPromptDisabled,
          'ai-prompt-shell--disabled': aiPromptDisabled,
        }"
      >
        <div
          v-if="attachedDocuments.length || extraCanvasSources.length"
          class="ai-prompt-attachments"
        >
          <q-chip
            v-for="source in extraCanvasSources"
            :key="source.key"
            dense
            class="ai-prompt-attachment-chip ai-prompt-attachment-chip--canvas"
            icon="mdi-database-arrow-right-outline"
          >
            <span class="ai-prompt-attachment-chip__label">{{ source.label }}</span>
            <q-tooltip class="bg-grey-10 text-grey-2">
              Data from the {{ source.nodeName }} node on the canvas
            </q-tooltip>
          </q-chip>
          <q-chip
            v-for="doc in attachedDocuments"
            :key="doc.id"
            dense
            :removable="!aiPromptDisabled"
            class="ai-prompt-attachment-chip"
            :icon="getFileIcon(doc.file)"
            @remove="removeAttachment(doc.id)"
          >
            <span class="ai-prompt-attachment-chip__label">{{ doc.title }}</span>
          </q-chip>
        </div>

        <textarea
          ref="promptRef"
          v-model="prompt"
          class="ai-prompt-input"
          :class="{ 'ai-prompt-input--disabled': aiPromptDisabled }"
          rows="6"
          :maxlength="MAX_PROMPT_LENGTH"
          :placeholder="aiPromptDisabled ? disabledPlaceholder : promptPlaceholder"
          :disabled="aiPromptDisabled"
          :readonly="aiPromptDisabled"
          @focus="onFocus"
          @blur="focused = false"
          @keydown="onKeydown"
          @input="autoResize"
        />

        <div class="ai-prompt-toolbar">
          <q-btn
            flat
            round
            dense
            size="xs"
            icon="attach_file"
            class="ai-prompt-attach"
            aria-label="Attach from Documents"
            :disable="aiPromptDisabled"
            @click="openDocumentsDialog"
          >
            <q-tooltip class="bg-grey-10 text-grey-2">
              {{ aiPromptDisabled ? 'AI assistant disabled' : 'Attach from Documents' }}
            </q-tooltip>
          </q-btn>
          <span
            v-if="!aiPromptDisabled && promptCharCount < MIN_PROMPT_LENGTH"
            class="ai-prompt-min-hint"
          >
            {{ promptCharCount }}/{{ MIN_PROMPT_LENGTH }}
          </span>
          <span
            v-else-if="!aiPromptDisabled && prompt.length >= MAX_PROMPT_LENGTH"
            class="ai-prompt-max-hint"
          >
            {{ prompt.length }}/{{ MAX_PROMPT_LENGTH }}
          </span>
          <span
            v-else-if="!aiPromptDisabled && !hasData"
            class="ai-prompt-min-hint"
          >
            Attach a file
          </span>
          <span
            v-else-if="aiPromptDisabled"
            class="ai-prompt-disabled-hint"
          >
            Disabled
          </span>
          <q-space />
          <q-btn
            flat
            round
            dense
            size="xs"
            icon="history"
            class="ai-prompt-history"
            aria-label="Conversation history"
            @click="openHistory"
          >
            <q-tooltip class="bg-grey-10 text-grey-2">Conversation history</q-tooltip>
          </q-btn>
          <q-btn
            round
            unelevated
            dense
            size="xs"
            icon="send"
            class="ai-prompt-send"
            :class="{ 'ai-prompt-send--active': canSend }"
            :disable="!canSend"
            :loading="sending"
            aria-label="Send prompt"
            @click="handleSend"
          />
        </div>
      </div>
    </q-card-section>

    <q-dialog v-model="showDocumentsDialog" maximized>
      <q-card dark class="file-picker-dialog editor-node-dialog-card">
        <q-card-section class="row items-center file-picker-dialog__header">
          <div class="file-picker-dialog__title">Attach from Documents</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section class="file-picker-dialog__body">
          <div class="file-picker-dialog__section">
            <div class="file-picker-dialog__section-title">Upload new file</div>
            <q-uploader
              label="Drop a document here or browse"
              auto-upload
              accept=".json,.csv,.xlsx,.xls,.txt,.pdf,.md"
              field-name="file"
              :factory="factoryFn"
              @uploaded="handleUploadSuccess"
              @failed="handleUploadError"
              flat
              dark
              class="full-width"
            />
          </div>

          <div class="file-picker-dialog__section">
            <div class="file-picker-dialog__section-title">
              Select existing documents
              <span class="file-picker-dialog__hint">(up to {{ MAX_ATTACHED_DOCUMENTS }})</span>
            </div>
            <DocumentFilePickerList
              v-model="dialogSelection"
              multiple
              :files="userDocuments"
              :loading="loading"
              :visible="showDocumentsDialog"
              :promote-file-id="promotedFileId"
              :max-selected="MAX_ATTACHED_DOCUMENTS"
              empty-message="No documents found. Upload one to attach."
              :get-file-icon="getFileIcon"
              :format-date="formatDate"
              :format-file-size="formatFileSize"
            />
          </div>
        </q-card-section>

        <q-card-actions
          align="right"
          class="file-picker-dialog__actions"
        >
          <q-btn flat no-caps label="Cancel" v-close-popup />
          <q-btn
            color="primary"
            no-caps
            label="Attach"
            :disable="!dialogSelection.length"
            @click="confirmAttachments"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <NodeInfoDialog
      v-if="historyMounted"
      v-model="showHistory"
      :node-item="HISTORY_ITEM"
      kicker="AI assistant"
      clear-label="Clear history"
      :panel-props="historyPanelProps"
    />
  </q-card>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, onUnmounted, nextTick, defineAsyncComponent,
} from 'vue';
import { useQuasar, date } from 'quasar';
import { useContentapiStore } from 'src/stores/contentapi-store';
import { useAuthStore } from 'src/stores/auth-store';
import { usePricingStore } from 'src/stores/pricing-store';
import { api } from 'src/boot/axios';
import DocumentFilePickerList from 'src/components/Files/DocumentFilePickerList.vue';

// Loaded on the first click of the history button, like the node dialogs in NodeEditor.vue.
const NodeInfoDialog = defineAsyncComponent(() => import('src/components/Editor/NodeInfoDialog.vue'));

const props = defineProps({
  workflowId: {
    type: Number,
    required: true,
  },
  /** The canvas's node items: source nodes with data give the prompt data without an attachment. */
  nodeItems: {
    type: Array,
    default: () => [],
  },
});

/**
 * Sends the prompt and attached document ids to POST api/node_editor/ai_assistant/.
 * The backend also uses what the workflow's source nodes load (canvasSources),
 * so a canvas that already has data needs no attachment.
 * When the assistant proposes nodes, emits `apply-change` with `result.change`
 * (create_node / connect_nodes edits) for the canvas to draw and save.
 */
const emit = defineEmits(['apply-change']);

const $q = useQuasar();
const contentapiStore = useContentapiStore();
const authStore = useAuthStore();
const pricingStore = usePricingStore();

const promptRef = ref(null);
const prompt = ref('');
const focused = ref(false);
const loading = ref(false);
const sending = ref(false);
const showDocumentsDialog = ref(false);
const attachedDocuments = ref([]);
const dialogSelection = ref([]);
const promotedFileId = ref(null);

/** The history dialog: NodeInfoDialog showing the AIAssistant.vue panel. */
const HISTORY_ITEM = Object.freeze({ id: 'ai-history', name: 'Conversation history', original_id: 'ai_assistant' });
const historyMounted = ref(false);
const showHistory = ref(false);
/** Bumped after each answer, so the history reloads if it is open. */
const historyVersion = ref(0);

const storageKey = computed(() => `workflow-ai-prompt:${props.workflowId}`);

const MIN_PROMPT_LENGTH = 20;
const MAX_PROMPT_LENGTH = 2000;
const MAX_ATTACHED_DOCUMENTS = 3;

/** Base height of the prompt box and the gap it must keep above the library panel's border. */
const BASE_PROMPT_HEIGHT = 160;
const HARD_MAX_PROMPT_HEIGHT = 420;
const PROMPT_GROWTH_GAP = 24;

const promptPlaceholder = 'Describe what you want…';
const disabledPlaceholder = 'AI assistant is disabled for your plan…';

const aiPromptDisabled = computed(() => pricingStore.workflowAiPromptDisabled);

const promptCharCount = computed(() => prompt.value.trim().length);

/** Source nodes that read a document: FILE_SOURCE_TYPES in ai_assistant/service.py. */
const FILE_SOURCE_NODE_IDS = new Set(['read_csv', 'read_excel', 'read_json', 'text_loader']);

/**
 * Data already on the canvas: one entry per file the read nodes load, and one per
 * other source node (Read SQL, Get API) that has loaded a table.
 */
const canvasSources = computed(() => {
  const sources = new Map();
  (props.nodeItems || []).forEach((item) => {
    const nodeName = item?.name || item?.original_name;
    if (FILE_SOURCE_NODE_IDS.has(String(item?.original_id || '').toLowerCase())) {
      const fileId = Number(item?.formData?.file_id);
      if (!Number.isInteger(fileId) || fileId < 1) return;
      const doc = contentapiStore.documents.find((d) => d.id === fileId);
      const key = `file-${fileId}`;
      if (!sources.has(key)) {
        sources.set(key, {
          key, fileId, nodeName, label: doc?.title || nodeName,
        });
      }
    } else if (
      item?.type === 'sourceAnchor'
      && item.response_data?.parquet_file_id
      && item.response_data.pipeline_status !== 'error'
    ) {
      const key = `node-${item.id}`;
      sources.set(key, { key, nodeName, label: nodeName });
    }
  });
  return [...sources.values()];
});

/** Canvas files not also attached, so a file never shows twice. */
const extraCanvasSources = computed(() => {
  const attached = new Set(attachedDocuments.value.map((doc) => doc.id));
  return canvasSources.value.filter((source) => !attached.has(source.fileId));
});

const hasData = computed(
  () => attachedDocuments.value.length > 0 || canvasSources.value.length > 0,
);

const canSend = computed(() => {
  if (aiPromptDisabled.value || sending.value) return false;
  // Nodes are built from data: an attached file or one a read node on the canvas loads.
  if (!hasData.value) return false;
  const count = promptCharCount.value;
  return count >= MIN_PROMPT_LENGTH && count <= MAX_PROMPT_LENGTH;
});

const userId = computed(() => authStore.userId);
const documents = computed(() => contentapiStore.documents);
const currentUserId = computed(() => Number(userId.value));

/** Same collection as Documents page and Read* nodes (Ruzivoflow data files). */
const DOCUMENTS_COLLECTION_ID = 4;

const userDocuments = computed(() => documents.value.filter(
  (doc) => doc.uploaded_by_user === currentUserId.value
    && doc.collection === DOCUMENTS_COLLECTION_ID,
));

function getBearerAuthHeaders() {
  const access = authStore.token?.access;
  if (!access) return null;
  return { Authorization: `Bearer ${access}` };
}

function loadPersistedPrompt() {
  try {
    const saved = localStorage.getItem(storageKey.value);
    if (saved) prompt.value = saved;
  } catch {
    // ignore storage errors
  }
}

/**
 * Available room between the textarea's top and the library panel's bottom
 * border, minus the toolbar below it and a small gap — so the box can grow
 * while composing without ever crossing into (or touching) that border.
 */
function computeMaxPromptHeight(el) {
  const shell = el.closest('.node-library-shell');
  if (!shell) return HARD_MAX_PROMPT_HEIGHT;

  const shellBottom = shell.getBoundingClientRect().bottom;
  const elTop = el.getBoundingClientRect().top;
  const toolbarEl = el.parentElement?.querySelector('.ai-prompt-toolbar');
  const belowSpace = toolbarEl ? toolbarEl.getBoundingClientRect().height : 32;
  const available = shellBottom - elTop - belowSpace - PROMPT_GROWTH_GAP;

  return Math.min(HARD_MAX_PROMPT_HEIGHT, Math.max(BASE_PROMPT_HEIGHT, available));
}

/**
 * Grows the textarea to fit its content but never shrinks it while there's
 * text — a prompt reloaded from storage must not visually collapse
 * the box below whatever height it already grew to. Resets to the base
 * height only once the prompt is fully cleared.
 */
function autoResize() {
  const el = promptRef.value;
  if (!el) return;

  if (!prompt.value) {
    el.style.height = `${BASE_PROMPT_HEIGHT}px`;
    return;
  }

  const maxHeight = computeMaxPromptHeight(el);
  const currentHeight = el.offsetHeight;
  el.style.height = 'auto';
  const contentHeight = el.scrollHeight;
  const nextHeight = Math.min(
    Math.max(contentHeight, currentHeight, BASE_PROMPT_HEIGHT),
    maxHeight,
  );
  el.style.height = `${nextHeight}px`;
}

function handleWindowResize() {
  nextTick(autoResize);
}

async function refreshDocuments() {
  loading.value = true;
  try {
    await contentapiStore.fetchDocuments();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to load documents' });
  } finally {
    loading.value = false;
  }
}

function notifyLong(type, message) {
  $q.notify({
    type, message, multiLine: true, timeout: 8000,
  });
}

async function handleSend() {
  const trimmed = prompt.value.trim();
  if (!canSend.value) return;

  sending.value = true;
  try {
    const { data } = await api.post('api/node_editor/ai_assistant/', {
      message: trimmed,
      file_ids: attachedDocuments.value.map((doc) => doc.id),
      workflow_id: props.workflowId,
    });
    const { result } = data;
    historyVersion.value += 1;

    // No files attached: a plain chat answer.
    if (!result) {
      notifyLong('info', data.answer);
      return;
    }

    // clarify / unsupported: keep the prompt so the user can rephrase it.
    if (result.status !== 'workflow' || !result.change) {
      notifyLong('warning', result.message);
      return;
    }

    emit('apply-change', result.change);
    notifyLong('positive', result.message);
    prompt.value = '';
    attachedDocuments.value = [];
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: err?.response?.data?.detail || 'The AI assistant could not answer.',
    });
  } finally {
    sending.value = false;
  }
}

watch(prompt, (value) => {
  try {
    localStorage.setItem(storageKey.value, value);
  } catch {
    // ignore storage errors
  }
  nextTick(autoResize);
});

watch(showDocumentsDialog, (open) => {
  if (open) {
    dialogSelection.value = attachedDocuments.value.map((doc) => ({ ...doc }));
    refreshDocuments();
  } else {
    promotedFileId.value = null;
  }
});

// Titles for the canvas chips; the node name stands in until they load.
watch(() => canvasSources.value.length, (count) => {
  if (count && !contentapiStore.documents.length) {
    contentapiStore.fetchDocuments().catch(() => null);
  }
}, { immediate: true });

onMounted(() => {
  loadPersistedPrompt();
  nextTick(autoResize);
  window.addEventListener('resize', handleWindowResize);
  void (async () => {
    try {
      await Promise.all([
        pricingStore.fetchPlans(),
        pricingStore.fetchMyEntitlements().catch(() => null),
      ]);
    } catch {
      // Entitlements fall back to default plan from catalog.
    }
  })();
});

onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize);
});

function onFocus() {
  if (aiPromptDisabled.value) return;
  focused.value = true;
}

function onKeydown(event) {
  if (aiPromptDisabled.value) {
    event.preventDefault();
    return;
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    if (canSend.value) handleSend();
  }
}

function openHistory() {
  historyMounted.value = true;
  showHistory.value = true;
}

/** "Ask again" in the history: the question goes back in the box; nothing is sent. */
function askAgain(question) {
  if (aiPromptDisabled.value) return;
  prompt.value = question;
  showHistory.value = false;
  nextTick(() => promptRef.value?.focus());
}

const historyPanelProps = computed(() => ({
  workflowId: props.workflowId,
  refreshKey: historyVersion.value,
  allowAskAgain: !aiPromptDisabled.value,
  onAskAgain: askAgain,
}));

function removeAttachment(id) {
  attachedDocuments.value = attachedDocuments.value.filter((doc) => doc.id !== id);
}

function confirmAttachments() {
  attachedDocuments.value = dialogSelection.value
    .slice(0, MAX_ATTACHED_DOCUMENTS)
    .map((doc) => ({ ...doc }));
}

function openDocumentsDialog() {
  if (aiPromptDisabled.value) return;
  showDocumentsDialog.value = true;
}

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return date.formatDate(dateStr, 'MMM DD, YYYY HH:mm');
};

const formatFileSize = (bytes) => {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
};

const getFileExtension = (fileUrl) => {
  if (!fileUrl) return '';
  const parts = fileUrl.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

const getFileIcon = (fileUrl) => {
  const ext = getFileExtension(fileUrl);
  const iconMap = {
    json: 'mdi-code-json',
    csv: 'mdi-file-delimited',
    xls: 'mdi-file-excel',
    xlsx: 'mdi-file-excel',
    pdf: 'mdi-file-pdf-box',
    md: 'mdi-language-markdown',
    txt: 'mdi-file-document-outline',
  };
  return iconMap[ext] || 'mdi-file-document-outline';
};

const factoryFn = () => {
  const authHeaders = getBearerAuthHeaders();
  return {
    url: `${api.defaults.baseURL}api/content_api/documents/`,
    method: 'POST',
    fieldName: 'file',
    formFields: [
      { name: 'collection', value: DOCUMENTS_COLLECTION_ID },
    ],
    headers: [
      ...(authHeaders
        ? [
          { name: 'Authorization', value: authHeaders.Authorization },
        ]
        : []),
      { name: 'Accept', value: 'application/json' },
    ],
  };
};

const handleUploadSuccess = (info) => {
  $q.notify({ type: 'positive', message: 'Document uploaded successfully' });
  refreshDocuments().then(() => {
    const uploadedFileId = info?.xhr?.response ? JSON.parse(info.xhr.response)?.id : null;
    if (!uploadedFileId) return;
    const newDoc = userDocuments.value.find((doc) => doc.id === uploadedFileId);
    if (!newDoc) return;
    promotedFileId.value = newDoc.id;
    if (!dialogSelection.value.some((doc) => doc.id === newDoc.id)) {
      dialogSelection.value.push(newDoc);
    }
    // Attach it right away, so closing the dialog with ✕ doesn't lose it.
    if (
      attachedDocuments.value.length < MAX_ATTACHED_DOCUMENTS
      && !attachedDocuments.value.some((doc) => doc.id === newDoc.id)
    ) {
      attachedDocuments.value.push({ ...newDoc });
    }
  });
};

const handleUploadError = () => {
  $q.notify({ type: 'negative', message: 'Upload failed. Please try again.' });
};
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.workflow-ai-card {
  width: 100%;
  max-width: 100%;
  margin-bottom: 12px;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

.workflow-ai-card__body {
  width: 100%;
  padding-top: 4px !important;
  padding-bottom: 4px !important;
}

.ai-prompt-shell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 10px 10px 8px;
  border-radius: 18px;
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

.ai-prompt-shell--disabled {
  opacity: 0.72;
  filter: grayscale(0.35);
  border-color: rgba(100, 116, 139, 0.35);
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.72) 0%, rgba(15, 23, 42, 0.65) 100%);
  box-shadow: none;
  cursor: not-allowed;
}

.ai-prompt-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ai-prompt-attachment-chip {
  max-width: 100%;
  background: rgba(2, 6, 23, 0.55) !important;
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #e2e8f0 !important;
}

.ai-prompt-attachment-chip--canvas {
  border-style: dashed;
  border-color: rgba(56, 189, 248, 0.35);
}

.ai-prompt-attachment-chip__label {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-prompt-input {
  display: block;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  min-height: 160px;
  max-height: 420px;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  color: #e2e8f0;
  font-size: 13px;
  line-height: 1.45;
  font-family: Inter, Helvetica, sans-serif;
  padding: 2px 4px 0;
}

.ai-prompt-input::placeholder {
  color: rgba(148, 163, 184, 0.78);
}

.ai-prompt-input--disabled,
.ai-prompt-input:disabled {
  color: rgba(148, 163, 184, 0.72);
  cursor: not-allowed;
  -webkit-text-fill-color: rgba(148, 163, 184, 0.72);
  opacity: 1;
}

.ai-prompt-input--disabled::placeholder,
.ai-prompt-input:disabled::placeholder {
  color: rgba(100, 116, 139, 0.9);
}

.ai-prompt-disabled-hint {
  font-size: 11px;
  color: rgba(148, 163, 184, 0.7);
  white-space: nowrap;
  user-select: none;
}

.ai-prompt-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-top: 2px;
}

.ai-prompt-min-hint {
  font-size: 11px;
  color: rgba(148, 163, 184, 0.75);
  white-space: nowrap;
  user-select: none;
}

.ai-prompt-max-hint {
  font-size: 11px;
  color: rgba(251, 191, 36, 0.9);
  white-space: nowrap;
  user-select: none;
}

.ai-prompt-attach,
.ai-prompt-history,
.ai-prompt-send {
  width: 26px;
  height: 26px;
  min-height: 26px;
  min-width: 26px;
}

.ai-prompt-attach :deep(.q-icon),
.ai-prompt-history :deep(.q-icon),
.ai-prompt-send :deep(.q-icon) {
  font-size: 15px;
}

.ai-prompt-attach,
.ai-prompt-history {
  color: rgba(148, 163, 184, 0.9) !important;
}

.ai-prompt-attach:hover,
.ai-prompt-history:hover {
  color: #38bdf8 !important;
  background: rgba(56, 189, 248, 0.1) !important;
}

.ai-prompt-send {
  background: rgba(51, 65, 85, 0.85) !important;
  color: rgba(148, 163, 184, 0.65) !important;
  transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
}

.ai-prompt-send--active {
  background: linear-gradient(180deg, #0ea5e9 0%, #0284c7 100%) !important;
  color: #f8fafc !important;
}

.ai-prompt-send--active:hover {
  transform: translateY(-1px);
}

.file-picker-dialog__hint {
  margin-left: 4px;
  font-size: 0.75rem;
  font-weight: 500;
  color: rgba(148, 163, 184, 0.75);
}
</style>

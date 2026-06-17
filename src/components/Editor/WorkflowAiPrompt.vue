<template>
  <q-card flat class="workflow-ai-card">
    <q-card-section class="workflow-ai-card__body q-py-xs q-px-none">
      <div
        class="ai-prompt-shell"
        :class="{ 'ai-prompt-shell--focused': focused }"
      >
        <div
          v-if="promptMode === 'start' && attachedDocuments.length"
          class="ai-prompt-attachments"
        >
          <q-chip
            v-for="doc in attachedDocuments"
            :key="doc.id"
            dense
            removable
            class="ai-prompt-attachment-chip"
            :icon="getFileIcon(doc.file)"
            @remove="removeAttachment(doc.id)"
          >
            <span class="ai-prompt-attachment-chip__label">{{ doc.title }}</span>
          </q-chip>
        </div>

        <div class="ai-prompt-mode">
          <q-btn-toggle
            v-model="promptMode"
            dense
            no-caps
            unelevated
            toggle-color="primary"
            class="ai-prompt-mode-toggle"
            :options="promptModeOptions"
          />
        </div>

        <textarea
          ref="promptRef"
          v-model="prompt"
          class="ai-prompt-input"
          rows="5"
          :maxlength="maxPromptLengthForMode"
          :placeholder="promptPlaceholder"
          @focus="focused = true"
          @blur="focused = false"
          @keydown="onKeydown"
          @input="autoResize"
        />

        <div class="ai-prompt-toolbar">
          <q-btn
            v-if="promptMode === 'start'"
            flat
            round
            dense
            size="xs"
            icon="attach_file"
            class="ai-prompt-attach"
            aria-label="Attach from Documents"
            @click="openDocumentsDialog"
          >
            <q-tooltip class="bg-grey-10 text-grey-2">Attach from Documents</q-tooltip>
          </q-btn>
          <span
            v-if="promptCharCount < minPromptLengthForMode"
            class="ai-prompt-min-hint"
          >
            {{ promptCharCount }}/{{ minPromptLengthForMode }}
          </span>
          <span
            v-else-if="prompt.length >= maxPromptLengthForMode"
            class="ai-prompt-max-hint"
          >
            {{ prompt.length }}/{{ maxPromptLengthForMode }}
          </span>
          <span
            v-else-if="promptMode === 'start' && !attachedDocuments.length"
            class="ai-prompt-file-hint"
          >
            File required
          </span>
          <q-space />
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

    <q-dialog v-model="showDocumentsDialog">
      <q-card dark class="documents-picker-dialog editor-node-dialog-card">
        <q-card-section class="row items-center q-pb-none">
          <div class="text-h6">Attach from Documents</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section>
          <q-card flat bordered class="q-mb-md">
            <q-card-section>
              <div class="text-subtitle2 q-mb-sm">Upload New File</div>
              <q-uploader
                label="Upload a document"
                auto-upload
                accept=".json,.csv,.xlsx,.xls,.txt,.pdf,.md"
                field-name="file"
                :factory="factoryFn"
                @uploaded="handleUploadSuccess"
                @failed="handleUploadError"
                flat
                bordered
                dark
                class="full-width"
              />
            </q-card-section>
          </q-card>

          <q-card flat bordered>
            <q-card-section>
              <div class="text-subtitle2 q-mb-sm">Select from Documents</div>
              <q-list
                v-if="!loading && userDocuments.length > 0"
                separator
                dark
              >
                <q-item
                  v-for="doc in userDocuments"
                  :key="doc.id"
                  clickable
                  v-ripple
                  :active="isDocSelected(doc.id)"
                  active-class="bg-primary"
                  @click="toggleDocumentSelection(doc)"
                >
                  <q-item-section avatar>
                    <q-icon :name="getFileIcon(doc.file)" size="sm" />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label class="text-white">{{ doc.title }}</q-item-label>
                    <q-item-label caption>
                      {{ formatFileSize(doc.file_size) }} • {{ formatDate(doc.created_at) }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-icon
                      v-if="isDocSelected(doc.id)"
                      name="check_circle"
                      color="positive"
                    />
                  </q-item-section>
                </q-item>
              </q-list>

              <div v-else-if="loading" class="text-center q-pa-lg">
                <q-spinner color="primary" size="2.5em" />
                <div class="q-mt-sm text-caption">Loading documents...</div>
              </div>

              <div v-else class="text-center q-pa-lg text-grey-5">
                <q-icon name="folder_off" size="2.5em" />
                <div class="q-mt-sm text-caption">No documents found. Upload one to attach.</div>
              </div>
            </q-card-section>
          </q-card>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn
            color="primary"
            label="Attach"
            :disable="!dialogSelection.length"
            @click="confirmAttachments"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-card>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, nextTick,
} from 'vue';
import { useQuasar, date } from 'quasar';
import { useContentapiStore } from 'src/stores/contentapi-store';
import { useAuthStore } from 'src/stores/auth-store';
import { api } from 'src/boot/axios';

const props = defineProps({
  workflowId: {
    type: Number,
    required: true,
  },
});

const emit = defineEmits(['assistant-response']);

const $q = useQuasar();
const contentapiStore = useContentapiStore();
const authStore = useAuthStore();

const promptRef = ref(null);
const prompt = ref('');
const focused = ref(false);
const sending = ref(false);
const loading = ref(false);
const showDocumentsDialog = ref(false);
const attachedDocuments = ref([]);
const dialogSelection = ref([]);

const storageKey = computed(() => `workflow-ai-prompt:${props.workflowId}`);

const MIN_HELP_PROMPT_LENGTH = 100;
const MAX_HELP_PROMPT_LENGTH = 500;
const MIN_START_PROMPT_LENGTH = 50;
const MAX_START_PROMPT_LENGTH = 300;

const promptModeOptions = [
  { label: 'Start workflow', value: 'start' },
  { label: 'Help', value: 'help' },
];

const promptMode = ref('start');

const promptCharCount = computed(() => prompt.value.trim().length);

const minPromptLengthForMode = computed(() => (
  promptMode.value === 'help' ? MIN_HELP_PROMPT_LENGTH : MIN_START_PROMPT_LENGTH
));

const maxPromptLengthForMode = computed(() => (
  promptMode.value === 'help' ? MAX_HELP_PROMPT_LENGTH : MAX_START_PROMPT_LENGTH
));

const promptPlaceholder = computed(() => (
  promptMode.value === 'help'
    ? `Ask AI for help… (${MIN_HELP_PROMPT_LENGTH}–${MAX_HELP_PROMPT_LENGTH} characters)`
    : `Describe the workflow to start… (${MIN_START_PROMPT_LENGTH}–${MAX_START_PROMPT_LENGTH} characters, file required)`
));

const canSend = computed(() => {
  if (sending.value) return false;
  const count = promptCharCount.value;
  if (count < minPromptLengthForMode.value || count > maxPromptLengthForMode.value) {
    return false;
  }
  if (promptMode.value === 'start') {
    return attachedDocuments.value.length > 0;
  }
  return true;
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

function autoResize() {
  const el = promptRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 280)}px`;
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

async function handleSend() {
  const trimmed = prompt.value.trim();
  if (
    trimmed.length < minPromptLengthForMode.value
    || trimmed.length > maxPromptLengthForMode.value
    || sending.value
  ) return;
  if (promptMode.value === 'start' && !attachedDocuments.value.length) return;

  const authHeaders = getBearerAuthHeaders();
  if (!authHeaders) {
    $q.notify({
      type: 'negative',
      message: 'You must be logged in to use the AI assistant',
    });
    return;
  }

  sending.value = true;
  try {
    const { data } = await api.post(
      `node_editor/${props.workflowId}/assistant/`,
      {
        prompt: trimmed,
        document_ids: promptMode.value === 'start'
          ? attachedDocuments.value.map((doc) => doc.id)
          : [],
        mode: promptMode.value,
      },
      { headers: authHeaders },
    );

    emit('assistant-response', data);

    const summary = data.summary || data.message;
    if (data.mode === 'start') {
      $q.notify({
        type: 'positive',
        message: summary || 'Workflow created on canvas',
        caption: data.node_items?.length
          ? `${data.node_items.length} node(s), ${data.connections?.length || 0} connection(s)`
          : undefined,
      });
      if (promptMode.value === 'start') {
        attachedDocuments.value = [];
      }
    }
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: 'Failed to send prompt',
      caption: error?.response?.data?.detail || error?.message || undefined,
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
  }
});

watch(promptMode, (mode) => {
  if (mode === 'help') {
    attachedDocuments.value = [];
    dialogSelection.value = [];
    showDocumentsDialog.value = false;
  }
  const maxLen = mode === 'help' ? MAX_HELP_PROMPT_LENGTH : MAX_START_PROMPT_LENGTH;
  if (prompt.value.length > maxLen) {
    prompt.value = prompt.value.slice(0, maxLen);
  }
});

onMounted(() => {
  loadPersistedPrompt();
  nextTick(autoResize);
});

function onKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    if (canSend.value) handleSend();
  }
}

function isDocSelected(id) {
  return dialogSelection.value.some((doc) => doc.id === id);
}

function toggleDocumentSelection(doc) {
  const index = dialogSelection.value.findIndex((item) => item.id === doc.id);
  if (index >= 0) {
    dialogSelection.value.splice(index, 1);
  } else {
    dialogSelection.value.push(doc);
  }
}

function removeAttachment(id) {
  attachedDocuments.value = attachedDocuments.value.filter((doc) => doc.id !== id);
}

function confirmAttachments() {
  attachedDocuments.value = dialogSelection.value.map((doc) => ({ ...doc }));
}

function openDocumentsDialog() {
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
    url: `${api.defaults.baseURL}content_api/documents/`,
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
    if (newDoc && !isDocSelected(newDoc.id)) {
      dialogSelection.value.push(newDoc);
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

.ai-prompt-mode {
  margin-bottom: 2px;
}

.ai-prompt-mode-toggle {
  width: 100%;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(2, 6, 23, 0.45);
}

.ai-prompt-mode-toggle :deep(.q-btn) {
  flex: 1 1 0;
  min-height: 28px;
  font-size: 11px;
  color: rgba(203, 213, 225, 0.82);
}

.ai-prompt-mode-toggle :deep(.q-btn[aria-pressed='true']) {
  color: #f8fafc;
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
  min-height: 120px;
  max-height: 280px;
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

.ai-prompt-file-hint {
  font-size: 11px;
  color: rgba(148, 163, 184, 0.75);
  white-space: nowrap;
  user-select: none;
}

.ai-prompt-attach,
.ai-prompt-send {
  width: 26px;
  height: 26px;
  min-height: 26px;
  min-width: 26px;
}

.ai-prompt-attach :deep(.q-icon),
.ai-prompt-send :deep(.q-icon) {
  font-size: 15px;
}

.ai-prompt-attach {
  color: rgba(148, 163, 184, 0.9) !important;
}

.ai-prompt-attach:hover {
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

.documents-picker-dialog {
  width: min(560px, 92vw);
  max-width: 560px;
}
</style>

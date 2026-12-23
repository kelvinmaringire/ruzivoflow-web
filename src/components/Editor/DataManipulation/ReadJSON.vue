<template>
  <div class="editor-node-panel read-json-node-container">
    <!-- Compact File Picker Section -->
    <div class="row items-center q-gutter-sm q-mb-sm">
      <q-input
        :model-value="selectedFile?.title ?? ''"
        label="JSON File"
        readonly
        filled
        dense
        class="col"
        placeholder="Select JSON file"
      >
        <template #prepend>
          <q-icon
            :name="selectedFile ? getFileIcon() : 'mdi-file-document-outline'"
          />
        </template>
        <template #append>
          <q-btn
            flat
            dense
            round
            icon="close"
            v-if="selectedFile"
            @click="clearSelection"
            size="sm"
          />
        </template>
      </q-input>

      <q-btn
        color="primary"
        label="Select File"
        icon="folder"
        @click="showFileDialog = true"
        dense
        unelevated
      />

      <q-btn
        color="positive"
        label="Apply JSON"
        icon="send"
        :disable="!selectedFile"
        @click="handleApply"
        dense
        unelevated
        :loading="applying"
      />
    </div>

    <!-- File Metadata (Compact) -->
    <div v-if="selectedFile" class="file-metadata q-mb-sm">
      <q-chip
        dense
        :icon="getFileIcon()"
        :label="formatFileSize(selectedFile.file_size)"
        color="grey-8"
        text-color="white"
        size="sm"
      />
      <q-chip
        dense
        icon="schedule"
        :label="formatDate(selectedFile.created_at)"
        color="grey-8"
        text-color="white"
        size="sm"
        class="q-ml-xs"
      />
    </div>

    <!-- File Picker Dialog -->
    <q-dialog v-model="showFileDialog" maximized>
      <q-card dark class="file-picker-dialog editor-node-dialog-card">
        <q-card-section class="row items-center file-picker-dialog__header">
          <div class="file-picker-dialog__title">Select or Upload JSON File</div>
          <q-space />
          <q-btn
            icon="close"
            flat
            round
            dense
            v-close-popup
          />
        </q-card-section>

        <q-card-section class="file-picker-dialog__body">
          <div class="file-picker-dialog__section">
            <div class="file-picker-dialog__section-title">Upload new file</div>
            <q-uploader
              label="Drop a JSON file here or browse"
              auto-upload
              accept=".json"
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
            <DocumentFilePickerList
              v-model="dialogSelectedFile"
              :files="jsonFiles"
              :loading="loading"
              :visible="showFileDialog"
              :promote-file-id="promotedFileId"
              empty-message="No JSON files found. Upload one to get started."
              :get-file-icon="getFileIcon"
              :format-date="formatDate"
              :format-file-size="formatFileSize"
              @confirm="confirmFileSelection"
            />
          </div>
        </q-card-section>

        <q-card-actions
          align="right"
          class="file-picker-dialog__actions"
        >
          <q-btn
            flat
            no-caps
            label="Cancel"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <PlotlyTablePreview
      v-model:preview-max-rows="previewMaxRows"
      class="q-mt-sm"
      :response-data="nodeItem?.response_data"
      :loading="previewRefreshing || applying"
    />

    <!-- Statistics (Compact) -->
    <div v-if="stats" class="stats-container q-mt-sm">
      <q-list dense bordered separator dark>
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">Dataset Statistics</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Rows</q-item-label>
            <q-item-label>{{ stats.rows }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Columns</q-item-label>
            <q-item-label>{{ stats.columns }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="stats.column_names?.length">
          <q-item-section>
            <q-item-label caption>Column Names</q-item-label>
            <q-item-label class="text-caption">
              {{ stats.column_names.join(', ') }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </div>

    <div
      v-if="!hasTablePreview && !stats"
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon
        name="table_rows"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Select a JSON file and apply to load a preview and statistics here.
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, onMounted, watch,
} from 'vue';
import { useQuasar, date } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useContentapiStore } from 'src/stores/contentapi-store';
import { useAuthStore } from 'src/stores/auth-store';
import { api } from 'src/boot/axios';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import DocumentFilePickerList from 'src/components/Files/DocumentFilePickerList.vue';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
  hasTablePreviewData,
} from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'ReadJsonNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();
const authStore = useAuthStore();

const showFileDialog = ref(false);
const selectedFile = ref(null);
const dialogSelectedFile = ref(null);
const promotedFileId = ref(null);
const loading = ref(false);
const applying = ref(false);
const previewRefreshing = ref(false);
const previewMaxRows = ref(5);

// Kept apart from selectedFile: the saved id is known before the document list loads.
const fileId = ref(null);

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const stats = computed(() => nodeItem.value?.response_data?.stats);
const hasTablePreview = computed(() => hasTablePreviewData(nodeItem.value?.response_data));

const currentUserId = computed(() => Number(authStore.userId));

const getFileExtension = (fileUrl) => {
  if (!fileUrl) return '';
  const parts = fileUrl.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

const jsonFiles = computed(() => contentapiStore.documents.filter(
  (doc) => doc.uploaded_by_user === currentUserId.value
    && doc.collection === 4
    && getFileExtension(doc.file) === 'json',
));

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    if (fd?.file_id) fileId.value = fd.file_id;
    const previewRows = readPreviewMaxRowsFromFormData(fd);
    if (previewRows != null) previewMaxRows.value = previewRows;
  },
  { immediate: true },
);

watch(selectedFile, (file) => {
  fileId.value = file?.id ?? null;
});

watch(
  () => [nodeItem.value?.formData?.file_id, jsonFiles.value.length],
  ([savedId]) => {
    const file = jsonFiles.value.find((f) => f.id === savedId);
    if (file && selectedFile.value?.id !== file.id) {
      selectedFile.value = file;
    }
  },
  { immediate: true },
);

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return date.formatDate(dateStr, 'MMM DD, YYYY HH:mm');
};

const formatFileSize = (bytes) => {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
};

// The picker only lists and accepts .json files.
const getFileIcon = () => 'mdi-code-json';

function buildFormPayload() {
  return {
    file_id: fileId.value,
    node_item_id: props.nodeItemId,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };
}

async function saveFormData() {
  nodeItem.value.formData = buildFormPayload();
  await editorStore.editNodeItemFormData(nodeItem.value);
}

const refreshDocuments = async () => {
  loading.value = true;
  try {
    await contentapiStore.fetchDocuments();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to load documents' });
  } finally {
    loading.value = false;
  }
};

const clearSelection = () => {
  selectedFile.value = null;
  // Explicit: the watcher won't fire if the saved file never resolved to a selection.
  fileId.value = null;
};

function confirmFileSelection(file) {
  selectedFile.value = file;
  showFileDialog.value = false;
}

const factoryFn = () => ({
  url: `${api.defaults.baseURL}api/content_api/documents/`,
  method: 'POST',
  fieldName: 'file',
  formFields: [
    { name: 'collection', value: 4 },
  ],
  headers: [
    { name: 'Authorization', value: `Bearer ${authStore.token.access}` },
    { name: 'Accept', value: 'application/json' },
  ],
});

function parseUploadedDocument(info) {
  try {
    const raw = info?.xhr?.response;
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

const handleUploadSuccess = (info) => {
  $q.notify({ type: 'positive', message: 'File uploaded successfully' });
  const uploaded = parseUploadedDocument(info);
  if (uploaded?.id != null) {
    const doc = {
      ...uploaded,
      collection: uploaded.collection ?? 4,
      uploaded_by_user: uploaded.uploaded_by_user ?? currentUserId.value,
    };
    contentapiStore.prependDocument(doc);
    promotedFileId.value = doc.id;
    dialogSelectedFile.value = doc;
  }
  refreshDocuments();
};

const handleUploadError = () => {
  $q.notify({ type: 'negative', message: 'Upload failed. Please try again.' });
};

watch(previewMaxRows, async () => {
  if (!fileId.value || !nodeItem.value?.response_data) return;

  previewRefreshing.value = true;
  try {
    await saveFormData();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to refresh table preview' });
  } finally {
    previewRefreshing.value = false;
  }
});

watch(showFileDialog, (isOpen) => {
  if (!isOpen) {
    promotedFileId.value = null;
    return;
  }
  dialogSelectedFile.value = selectedFile.value;
  refreshDocuments();
});

async function handleApply() {
  applying.value = true;
  try {
    await saveFormData();
    $q.notify({ type: 'positive', message: 'JSON applied successfully' });
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to apply JSON' });
  } finally {
    applying.value = false;
  }
}

onMounted(refreshDocuments);

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    clearSelection();
    previewMaxRows.value = 5;
  },
  buildFormPayload,
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.file-picker-dialog {
  min-width: 600px;
  max-width: 800px;
}
</style>

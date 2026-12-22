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
      class="q-mt-sm"
      :response-data="nodeItem?.response_data"
      :loading="previewRefreshing || applying"
      v-model:preview-max-rows="previewMaxRows"
      :toggle-disabled="previewRefreshing || applying"
    />

    <!-- Statistics (Compact) -->
    <div v-if="nodeItem?.response_data?.stats" class="stats-container q-mt-sm">
      <q-list dense bordered separator dark>
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">Dataset Statistics</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Rows</q-item-label>
            <q-item-label>{{ nodeItem?.response_data?.stats?.rows }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Columns</q-item-label>
            <q-item-label>{{ nodeItem?.response_data?.stats?.columns }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="nodeItem?.response_data?.stats?.column_names?.length">
          <q-item-section>
            <q-item-label caption>Column Names</q-item-label>
            <q-item-label class="text-caption">
              {{ nodeItem.response_data.stats.column_names.join(', ') }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </div>

    <div
      v-if="!hasTablePreview && !nodeItem?.response_data?.stats"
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
  readMaxRowsFromFormData,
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

const formData = ref({
  file_id: null,
  max_rows: null,
});

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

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

function syncFormDataFromNode(fd) {
  if (fd?.file_id) {
    formData.value.file_id = fd.file_id;
  }
  const maxRows = readMaxRowsFromFormData(fd);
  if (maxRows != null) {
    formData.value.max_rows = maxRows;
  }
  const previewRows = readPreviewMaxRowsFromFormData(fd);
  if (previewRows != null) {
    previewMaxRows.value = previewRows;
  }
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFormDataFromNode(fd),
  { immediate: true },
);

watch(selectedFile, (file) => {
  formData.value.file_id = file?.id ?? null;
});

watch(
  () => [nodeItem.value?.formData?.file_id, jsonFiles.value.length],
  ([fileId]) => {
    if (!fileId || jsonFiles.value.length === 0) return;
    const file = jsonFiles.value.find((f) => f.id === fileId);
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
  const payload = {
    file_id: formData.value.file_id,
    node_item_id: props.nodeItemId,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };
  if (formData.value.max_rows != null) {
    payload.max_rows = formData.value.max_rows;
  }
  return payload;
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
  formData.value.file_id = null;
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

async function refreshPreview() {
  if (!nodeItem.value || !formData.value.file_id) return;

  previewRefreshing.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to refresh table preview' });
  } finally {
    previewRefreshing.value = false;
  }
}

watch(previewMaxRows, () => {
  if (nodeItem.value?.response_data) refreshPreview();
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
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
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
  buildFormPayload: () => buildFormPayload(),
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

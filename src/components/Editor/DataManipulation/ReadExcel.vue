<template>
  <div class="read-excel-container">
    <!-- Compact File Picker Section -->
    <div class="row items-center q-gutter-sm q-mb-sm">
      <q-input
        v-model="selectedFileName"
        label="Excel File"
        readonly
        filled
        dense
        class="col"
        :placeholder="selectedFile ? selectedFileName : 'Select Excel file'"
      >
        <template #prepend>
          <q-icon
            :name="selectedFile ? getFileIcon(selectedFile.file) : 'mdi-file-document-outline'"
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
        label="Send"
        icon="send"
        :disable="!selectedFile"
        @click="handleSend"
        dense
        unelevated
        :loading="sending"
      />
    </div>

    <!-- File Metadata (Compact) -->
    <div v-if="selectedFile" class="file-metadata q-mb-sm">
      <q-chip
        dense
        :icon="getFileIcon(selectedFile.file)"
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
      <q-card dark class="file-picker-dialog">
        <q-card-section class="row items-center q-pb-none">
          <div class="text-h6">Select or Upload Excel File</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section>
          <!-- Upload Section -->
          <q-card flat bordered class="q-mb-md">
            <q-card-section>
              <div class="text-subtitle2 q-mb-sm">Upload New File</div>
              <q-uploader
                label="Upload Excel file"
                auto-upload
                accept=".xlsx,.xls"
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

          <!-- File List Section -->
          <q-card flat bordered>
            <q-card-section>
              <div class="text-subtitle2 q-mb-sm">Select Existing File</div>
              <q-list
                v-if="!loading && excelFiles.length > 0"
                separator
                dark
              >
                <q-item
                  v-for="file in excelFiles"
                  :key="file.id"
                  clickable
                  v-ripple
                  :active="selectedFile?.id === file.id"
                  active-class="bg-primary"
                  @click="selectFile(file)"
                >
                  <q-item-section avatar>
                    <q-icon :name="getFileIcon(file.file)" size="md" />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label class="text-white">{{ file.title }}</q-item-label>
                    <q-item-label caption>
                      {{ formatFileSize(file.file_size) }} • {{ formatDate(file.created_at) }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-icon
                      v-if="selectedFile?.id === file.id"
                      name="check_circle"
                      color="positive"
                    />
                  </q-item-section>
                </q-item>
              </q-list>

              <div v-else-if="loading" class="text-center q-pa-lg">
                <q-spinner color="primary" size="3em" />
                <div class="q-mt-md">Loading files...</div>
              </div>

              <div v-else class="text-center q-pa-lg text-grey-5">
                <q-icon name="folder_off" size="3em" />
                <div class="q-mt-md">No Excel files found. Upload one to get started.</div>
              </div>
            </q-card-section>
          </q-card>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn
            color="primary"
            label="Select"
            :disable="!selectedFile"
            @click="confirmSelection"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Data Table (Compact) -->
    <div v-if="nodeItem.response_data?.html_table" class="table-container q-mt-sm">
      <div v-html="sanitizedTable"></div>
    </div>

    <!-- Statistics (Compact) -->
    <div v-if="nodeItem.response_data?.stats" class="stats-container q-mt-sm">
      <q-list dense bordered separator dark>
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">Dataset Statistics</q-item-label>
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
  </div>
</template>

<script setup>
import {
  defineProps, ref, computed, onMounted, watch,
} from 'vue';
import { useQuasar, date } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';
import { useContentapiStore } from 'src/stores/contentapi-store';
import { useAuthStore } from 'src/stores/auth-store';
import { api } from 'src/boot/axios';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();
const authStore = useAuthStore();

const showFileDialog = ref(false);
const selectedFile = ref(null);
const selectedFileName = ref('');
const loading = ref(false);
const sending = ref(false);

const formData = ref({
  file_id: null,
  node_item_id: props.nodeItemId,
});

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

// Initialize file_id from existing formData if available
if (nodeItem.value?.formData?.file_id) {
  formData.value.file_id = nodeItem.value.formData.file_id;
}

const userId = computed(() => authStore.userId);
const documents = computed(() => contentapiStore.documents);
const currentUserId = computed(() => Number(userId.value));

// Helper functions (defined before use)
const getFileExtension = (fileUrl) => {
  if (!fileUrl) return '';
  const parts = fileUrl.split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

// Filter Excel files for current user
const excelFiles = computed(() => documents.value.filter(
  (doc) => {
    const ext = getFileExtension(doc.file);
    return doc.uploaded_by_user === currentUserId.value
      && doc.collection === 4
      && (ext === 'xlsx' || ext === 'xls');
  },
));

// Watch for selected file changes to update formData
watch(selectedFile, (newFile) => {
  if (newFile) {
    formData.value.file_id = newFile.id;
    selectedFileName.value = newFile.title;
  } else {
    formData.value.file_id = null;
    selectedFileName.value = '';
  }
});

// Load selected file if file_id exists
watch(() => nodeItem.value?.formData?.file_id, (fileId) => {
  if (fileId && excelFiles.value.length > 0) {
    const file = excelFiles.value.find((f) => f.id === fileId);
    if (file) {
      selectedFile.value = file;
      selectedFileName.value = file.title;
    }
  }
}, { immediate: true });

// Sanitize the HTML table to prevent XSS attacks
const sanitizedTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

// Helper functions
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

const getFileIcon = (fileUrl) => {
  const ext = getFileExtension(fileUrl);
  const iconMap = {
    json: 'mdi-code-json',
    csv: 'mdi-file-delimited',
    xls: 'mdi-file-excel',
    xlsx: 'mdi-file-excel',
  };
  return iconMap[ext] || 'mdi-file-document-outline';
};

// File operations
const refreshDocuments = async () => {
  loading.value = true;
  try {
    await contentapiStore.fetchDocuments();
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Failed to load documents' });
  } finally {
    loading.value = false;
  }
};

const selectFile = (file) => {
  selectedFile.value = file;
};

const confirmSelection = () => {
  if (selectedFile.value) {
    formData.value.file_id = selectedFile.value.id;
    selectedFileName.value = selectedFile.value.title;
  }
};

const clearSelection = () => {
  selectedFile.value = null;
  formData.value.file_id = null;
  selectedFileName.value = '';
};

// Upload factory function
const factoryFn = () => ({
  url: `${api.defaults.baseURL}content_api/documents/`,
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

const handleUploadSuccess = (info) => {
  $q.notify({ type: 'positive', message: 'File uploaded successfully' });
  refreshDocuments().then(() => {
    // Auto-select the newly uploaded file if we can find it
    const uploadedFileId = info?.xhr?.response ? JSON.parse(info.xhr.response)?.id : null;
    if (uploadedFileId) {
      const newFile = excelFiles.value.find((f) => f.id === uploadedFileId);
      if (newFile) {
        selectedFile.value = newFile;
        confirmSelection();
      }
    }
  });
};

const handleUploadError = () => {
  $q.notify({ type: 'negative', message: 'Upload failed. Please try again.' });
};

// Open dialog handler - fetch documents when opening
watch(showFileDialog, (isOpen) => {
  if (isOpen) {
    refreshDocuments();
  }
});

// Send handler
async function handleSend() {
  if (!selectedFile.value) {
    $q.notify({ type: 'warning', message: 'Please select a file first' });
    return;
  }

  sending.value = true;
  try {
    nodeItem.value.formData = formData.value;
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'File sent successfully' });
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Failed to send file' });
  } finally {
    sending.value = false;
  }
}

// Load documents on mount
onMounted(() => {
  refreshDocuments();
});
</script>

<style scoped>
.read-excel-container {
  padding: 8px;
}

.file-metadata {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.table-container {
  overflow-x: auto;
  max-width: 100%;
  margin-top: 8px;
  background-color: #273238;
  color: white;
  border-radius: 4px;
}

/* Style the table to match your dark theme */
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
  margin-top: 8px;
}

.file-picker-dialog {
  min-width: 600px;
  max-width: 800px;
}

.file-picker-dialog .q-card {
  background-color: #2d2d2d;
}
</style>

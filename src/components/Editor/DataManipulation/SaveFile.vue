<template>
  <div class="save-file-container">
    <!-- Format selector + Send -->
    <div class="row items-center q-gutter-sm q-mb-sm">
      <q-select
        v-model="selectedFormat"
        :options="formatOptions"
        label="File format"
        dense
        filled
        dark
        emit-value
        map-options
        class="col"
        placeholder="Choose format (CSV, JSON, or Excel)"
      >
        <template #prepend>
          <q-icon name="mdi-file-document-outline" />
        </template>
      </q-select>

      <q-btn
        color="positive"
        label="Send"
        icon="send"
        :disable="!selectedFormat"
        @click="handleSend"
        dense
        unelevated
        :loading="sending"
      />
    </div>

    <!-- Download section (when file is available) -->
    <div v-if="downloadUrl" class="download-section q-mb-sm">
      <q-btn
        color="primary"
        icon="download"
        label="Download file"
        :disable="!fileId"
        unelevated
        dense
        @click="handleDownload"
      />
    </div>

    <!-- Data Table -->
    <div v-if="nodeItem?.response_data?.html_table" class="table-container q-mt-sm">
      <div v-html="sanitizedTable" />
    </div>

    <!-- Statistics -->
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
  ref, computed, watch, onMounted,
} from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';
import { useContentapiStore } from 'src/stores/contentapi-store';
import { api } from 'src/boot/axios';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();

const selectedFormat = ref('');
const sending = ref(false);

const formatOptions = [
  { label: 'CSV', value: 'csv' },
  { label: 'JSON', value: 'json' },
  { label: 'Excel', value: 'excel' },
];

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const fileId = computed(() => nodeItem.value?.response_data?.file_id ?? null);

// Initialize format from existing formData (pre-populate before opening, like SelectColumns)
watch(
  () => nodeItem.value?.formData?.format,
  (format) => {
    if (format && ['csv', 'json', 'excel'].includes(format.toLowerCase())) {
      selectedFormat.value = format.toLowerCase();
    }
  },
  { immediate: true },
);

// Fetch documents when file_id becomes available (e.g. after workflow runs)
watch(
  fileId,
  async (newId, oldId) => {
    if (newId && newId !== oldId) {
      await contentapiStore.fetchDocuments();
    }
  },
);

// Download URL: prefer file_url/parquet_file_url, else resolve from file_id via documents
const downloadUrl = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return null;

  const id = rd.file_id;
  const directUrl = rd.file_url || rd.parquet_file_url;

  if (directUrl) {
    const base = api.defaults.baseURL.replace(/\/$/, '');
    const path = directUrl.startsWith('/') ? directUrl : `/${directUrl}`;
    return directUrl.startsWith('http') ? directUrl : `${base}${path}`;
  }

  if (id && contentapiStore.documents?.length) {
    const doc = contentapiStore.documents.find((d) => d.id === id);
    if (doc?.file_url) return doc.file_url;
    if (doc?.file) {
      const base = api.defaults.baseURL.replace(/\/$/, '');
      const path = doc.file.startsWith('/') ? doc.file : `/${doc.file}`;
      return doc.file.startsWith('http') ? doc.file : `${base}${path}`;
    }
  }

  // Fallback: link to document endpoint (backend may redirect to file)
  if (id) {
    return `${api.defaults.baseURL.replace(/\/$/, '')}/content_api/documents/${id}/`;
  }

  return null;
});

// Sanitize the HTML table to prevent XSS attacks
const sanitizedTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

function getSuggestedFilename() {
  const url = downloadUrl.value;
  if (!url) return 'save_file.json';
  try {
    const { pathname } = new URL(url, window.location.origin);
    const name = pathname.split('/').pop();
    return name || 'save_file.json';
  } catch {
    return 'save_file.json';
  }
}

async function handleDownload() {
  if (!fileId.value || !downloadUrl.value) return;
  try {
    const { data: blob } = await api.get(downloadUrl.value, { responseType: 'blob' });
    const filename = getSuggestedFilename();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (err) {
    $q.notify({ type: 'negative', message: 'Failed to download file' });
  }
}

async function handleSend() {
  if (!selectedFormat.value) {
    $q.notify({ type: 'warning', message: 'Please select a file format first' });
    return;
  }

  const format = selectedFormat.value.toLowerCase().trim();
  if (!['csv', 'json', 'excel'].includes(format)) {
    $q.notify({ type: 'warning', message: 'Format must be csv, json, or excel' });
    return;
  }

  sending.value = true;
  try {
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      format,
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'File saved successfully' });
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Failed to save file' });
  } finally {
    sending.value = false;
  }
}

// Populate documents when panel opens (before user interacts, like SelectColumns pattern)
onMounted(async () => {
  await contentapiStore.fetchDocuments();
});
</script>

<style scoped>
.save-file-container {
  padding: 8px;
}

.download-section {
  display: flex;
  align-items: center;
}

.table-container {
  overflow-x: auto;
  max-width: 100%;
  margin-top: 8px;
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
  margin-top: 8px;
}
</style>

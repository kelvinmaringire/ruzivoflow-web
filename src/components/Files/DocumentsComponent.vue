<template>
  <q-page class="q-pa-md bg-grey-10">
    <!-- Page Header -->
    <div class="text-h4 text-white q-mb-md">Ruzivoflow Documents</div>

    <!-- File Uploader -->
    <q-card dark class="q-mb-md">
      <q-card-section>

        <q-uploader
          label="Upload a file"
          auto-upload
          accept=".json,.csv,.xlsx,.xls"
          field-name="file"
          :factory="factoryFn"
          @uploaded="handleUploadSuccess"
          @failed="handleUploadError"
          flat
          bordered
          dark
          class="full-width"
        >
        </q-uploader>
      </q-card-section>
    </q-card>

    <!-- Table to Display User's Documents -->
    <q-card dark>
      <q-table
        title="Documents"
        flat
        bordered
        row-key="id"
        :rows="filteredDocuments"
        :columns="columns"
        :pagination="pagination"
        :loading="loading"
        selection="multiple"
        v-model:selected="selected"
        :selected-rows-label="getSelectedString"
        dark
      >
        <!-- Top-right Delete Button -->
        <template #top-right>
          <q-btn
            color="red"
            icon="delete"
            label="Delete Selected"
            :disable="!selected.length"
            @click="confirmDelete"
            class="q-ml-md"
          />
        </template>

        <!-- File Column -->
        <template #body-cell-file="props">
          <q-td :props="props">
            <div class="row items-center">
              <q-icon :name="getFileIcon(props.row.file)" class="q-mr-sm" />
              <a :href="props.row.file_url" target="_blank" class="text-primary">
                {{ props.row.title }}
              </a>
              <q-badge color="grey" class="q-ml-sm">
                {{ getFileExtension(props.row.file) }}
              </q-badge>
            </div>
          </q-td>
        </template>

        <!-- Created At Column -->
        <template #body-cell-created_at="props">
          <q-td :props="props">
            {{ formatDate(props.row.created_at) }}
          </q-td>
        </template>

        <!-- File Size Column -->
        <template #body-cell-file_size="props">
          <q-td :props="props">
            {{ formatFileSize(props.row.file_size) }}
          </q-td>
        </template>
      </q-table>
    </q-card>

    <!-- Delete Confirmation Dialog -->
    <q-dialog v-model="showDeleteDialog">
      <q-card dark>
        <q-card-section>
          <div class="text-h6">Confirm Deletion</div>
        </q-card-section>
        <q-card-section>
          Are you sure you want to delete {{ selected.length }} document(s)?
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" v-close-popup />
          <q-btn color="red" label="Delete" @click="deleteSelected" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useQuasar, date } from 'quasar';
import { useAuthStore } from '../../../stores/auth-store';
import { useContentapiStore } from '../../../stores/contentapi-store';

const $q = useQuasar();
const authStore = useAuthStore();
const contentapiStore = useContentapiStore();

const loading = ref(false);
const selected = ref([]);
const showDeleteDialog = ref(false);

const refreshDocuments = async () => {
  loading.value = true;
  try {
    await contentapiStore.fetchDocuments();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to refresh documents' });
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  refreshDocuments();
});

const userId = computed(() => authStore.userId);
const documents = computed(() => contentapiStore.documents);
const collections = computed(() => contentapiStore.collections);
const ruzivoflowCollection = computed(() => collections.value.find((col) => col.name === 'Ruzivoflow'));

const filteredDocuments = computed(() => documents.value.filter(
  (doc) => doc.uploaded_by_user === userId.value
      && doc.collection === ruzivoflowCollection.value?.id,
));

const columns = [
  {
    name: 'file', required: true, label: 'File', field: 'title', align: 'left', sortable: true,
  },
  {
    name: 'created_at', label: 'Uploaded', field: 'created_at', align: 'center', sortable: true,
  },
  {
    name: 'file_size', label: 'Size', field: 'file_size', align: 'right', sortable: true,
  },
];

const pagination = {
  sortBy: 'created_at',
  descending: true,
  page: 1,
  rowsPerPage: 10,
};

const formatDate = (dateStr) => date.formatDate(dateStr, 'YYYY-MM-DD HH:mm');

const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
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
  };
  return iconMap[ext] || 'mdi-file';
};

const getSelectedString = () => (selected.value.length > 0 ? `${selected.value.length} document(s) selected` : '');

const handleUploadSuccess = () => {
  $q.notify({ type: 'positive', message: 'Document uploaded successfully' });
  refreshDocuments();
};

const handleUploadError = () => {
  $q.notify({ type: 'negative', message: 'Upload failed. Please contact the administrator.' });
};

const confirmDelete = () => {
  showDeleteDialog.value = true;
};

const deleteSelected = async () => {
  loading.value = true;
  const ids = selected.value.map((item) => item.id);

  try {
    await contentapiStore.deleteDocuments(ids);
    $q.notify({ type: 'positive', message: 'Documents deleted successfully' });
    selected.value = [];
    showDeleteDialog.value = false;
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: 'Error deleting documents',
      caption: error?.response?.data?.detail || error?.message || undefined,
    });
  } finally {
    loading.value = false;
  }
};

// Factory function to handle file upload with custom headers
// Simplified factory function - only sends collection ID
const factoryFn = () => ({
  url: 'http://127.0.0.1:8000/content_api/documents/',
  method: 'POST',
  fieldName: 'file',
  formFields: [
    { name: 'collection', value: ruzivoflowCollection.value?.id },
  ],
  headers: [
    { name: 'Authorization', value: `Bearer ${authStore.token.access}` },
    { name: 'Accept', value: 'application/json' },
  ],
});

</script>

<style scoped>
/* Dark theme override */
.q-table,
.q-card {
  background-color: #2d2d2d;
}
</style>

<template>
  <q-page class="q-pa-md bg-grey-10">
    <!-- File Uploader -->
    <q-card dark class="q-mb-md">
      <q-card-section>
        <q-uploader
          ref="uploaderRef"
          label="Upload files"
          multiple
          accept=".json,.csv,.xlsx,.xls"
          :auto-upload="false"
          :disable="uploading"
          @added="onFilesAdded"
          flat
          bordered
          dark
          class="full-width"
        />
      </q-card-section>
    </q-card>

    <!-- Table to Display User's Documents -->
    <q-card dark>
      <q-card-section class="row items-center q-col-gutter-sm">
        <div class="col-12 col-sm">
          <div class="text-subtitle1 text-weight-bold">Your documents</div>
          <div class="text-caption text-grey-5">
            {{ filteredDocuments.length }} file(s)
            <span v-if="selected.length"> • {{ selected.length }} selected</span>
          </div>
        </div>
        <div class="col-12 col-sm-auto">
          <div class="row items-center justify-start justify-sm-end q-gutter-sm docs-toolbar">
            <q-btn
              unelevated
              rounded
              no-caps
              icon="refresh"
              color="primary"
              :loading="loading"
              label="Refresh"
              class="gt-xs"
              @click="refreshDocuments"
            />
            <q-btn
              unelevated
              rounded
              icon="refresh"
              color="primary"
              :loading="loading"
              class="lt-sm"
              aria-label="Refresh"
              @click="refreshDocuments"
            />

            <q-btn
              unelevated
              rounded
              no-caps
              icon="delete"
              color="negative"
              label="Delete selected"
              :disable="!selected.length"
              class="gt-xs"
              @click="confirmDelete"
            />
            <q-btn
              unelevated
              rounded
              icon="delete"
              color="negative"
              :disable="!selected.length"
              class="lt-sm"
              aria-label="Delete selected"
              @click="confirmDelete"
            />

            <q-input
              v-model="filter"
              dense
              outlined
              dark
              debounce="250"
              placeholder="Search…"
              class="docs-search"
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
              <template #append>
                <q-icon v-if="filter" name="close" class="cursor-pointer" @click="filter = ''" />
              </template>
            </q-input>
          </div>
        </div>
      </q-card-section>

      <q-separator />

      <q-table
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
        :filter="filter"
        dark
      >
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

        <template #body-cell-download="props">
          <q-td :props="props">
            <a
              href="#"
              class="docs-download-link"
              @click.prevent="handleDownload(props.row)"
            >
              Download
            </a>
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
import {
  ref, computed, onMounted, nextTick,
} from 'vue';
import { useQuasar, date } from 'quasar';
import { downloadDocument } from 'src/utils/documentDownload';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useAuthStore } from '../../../stores/auth-store';
import { useContentapiStore } from '../../../stores/contentapi-store';

const $q = useQuasar();
const authStore = useAuthStore();
const contentapiStore = useContentapiStore();

const loading = ref(false);
const uploading = ref(false);
const selected = ref([]);
const showDeleteDialog = ref(false);
const filter = ref('');
const uploaderRef = ref(null);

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
  {
    name: 'download', label: 'Download', field: 'id', align: 'center', sortable: false,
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

async function handleDownload(doc) {
  try {
    await downloadDocument(doc);
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to download file',
    });
  }
}

const clearUploaderQueue = async () => {
  uploading.value = false;
  await nextTick();
  uploaderRef.value?.reset();
};

const onFilesAdded = async (files) => {
  if (!files.length || uploading.value) return;

  const collectionId = ruzivoflowCollection.value?.id;
  if (!collectionId) {
    $q.notify({ type: 'negative', message: 'Collection not ready. Please refresh and try again.' });
    await clearUploaderQueue();
    return;
  }

  uploading.value = true;
  try {
    const { created, errors } = await contentapiStore.uploadDocuments(files, collectionId);

    if (created.length) {
      $q.notify({
        type: 'positive',
        message: `${created.length} document(s) uploaded successfully`,
      });
      await refreshDocuments();
    }

    if (errors.length) {
      const failedNames = errors.map((e) => e.file).join(', ');
      $q.notify({
        type: 'warning',
        message: `${errors.length} file(s) failed to upload`,
        caption: failedNames,
      });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Upload failed. Please contact the administrator.' });
  } finally {
    await clearUploaderQueue();
  }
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

</script>

<style scoped>
.q-table,
.q-card {
  background-color: #2d2d2d;
}

.docs-search {
  min-width: 260px;
}

.docs-toolbar {
  flex-wrap: nowrap;
}

.docs-download-link {
  color: #38bdf8;
  text-decoration: none;
}

.docs-download-link:hover {
  text-decoration: underline;
}

@media (max-width: 599px) {
  .docs-search {
    min-width: 100%;
  }

  .docs-toolbar {
    flex-wrap: wrap;
  }
}
</style>

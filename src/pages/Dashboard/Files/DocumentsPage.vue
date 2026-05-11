<template>
  <q-page class="docs-page">
    <div class="docs-wrap">
      <q-card class="docs-hero" flat bordered>
        <q-card-section class="row items-start q-col-gutter-md">
          <div class="col-12 col-sm">
            <div class="text-h5 text-weight-bold">Documents</div>
            <div class="text-body2 text-grey-4 q-mt-xs">
              Upload and manage your data files for Ruzivoflow.
            </div>
          </div>

          <div class="col-12 col-sm-auto">
            <div class="row items-center justify-start justify-sm-end q-gutter-sm">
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
            </div>
          </div>
        </q-card-section>
      </q-card>

      <q-card class="docs-card q-mt-md" flat bordered>
        <q-card-section>
          <div class="row items-center q-col-gutter-sm">
            <div class="col">
              <div class="text-subtitle1 text-weight-bold">Upload</div>
              <div class="text-caption text-grey-5">
                Supported: JSON, CSV, Excel.
              </div>
            </div>
          </div>
        </q-card-section>

        <q-separator class="docs-sep" />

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
            class="full-width docs-uploader"
          />
        </q-card-section>
      </q-card>

      <q-card class="docs-card q-mt-md" flat bordered>
        <q-card-section class="row items-center q-col-gutter-sm">
          <div class="col-12 col-sm">
            <div class="text-subtitle1 text-weight-bold">Your documents</div>
            <div class="text-caption text-grey-5">
              {{ filteredDocuments.length }} file(s)
              <span v-if="selected.length"> • {{ selected.length }} selected</span>
            </div>
          </div>
          <div class="col-12 col-sm-auto">
            <q-input
              v-model="filter"
              dense
              outlined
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
        </q-card-section>

        <q-separator class="docs-sep" />

        <q-table
          class="docs-table"
          flat
          row-key="id"
          :rows="filteredDocuments"
          :columns="columns"
          :pagination="pagination"
          :loading="loading"
          selection="multiple"
          v-model:selected="selected"
          :selected-rows-label="getSelectedString"
          :filter="filter"
          :grid="$q.screen.lt.md"
          :rows-per-page-options="[5, 10, 20, 50]"
          no-data-label="No documents yet."
          loading-label="Loading documents…"
        >
          <template #body-cell-file="props">
            <q-td :props="props">
              <div class="row items-center no-wrap q-gutter-sm">
                <q-icon :name="getFileIcon(props.row.file)" size="22px" class="docs-file-icon" />
                <div class="col">
                  <a :href="props.row.file_url" target="_blank" class="docs-file-link ellipsis">
                    {{ props.row.title }}
                  </a>
                  <div class="text-caption text-grey-5 q-mt-xs">
                    {{ formatDate(props.row.created_at) }}
                    •
                    {{ formatFileSize(props.row.file_size) }}
                  </div>
                </div>
                <q-badge color="grey-8" class="q-ml-xs">
                  {{ getFileExtension(props.row.file) }}
                </q-badge>
              </div>
            </q-td>
          </template>

          <template #body-cell-created_at="props">
            <q-td :props="props">
              {{ formatDate(props.row.created_at) }}
            </q-td>
          </template>

          <template #body-cell-file_size="props">
            <q-td :props="props" class="text-right">
              {{ formatFileSize(props.row.file_size) }}
            </q-td>
          </template>

          <template #item="props">
            <div class="col-12 col-sm-6 col-md-4">
              <q-card class="docs-item" flat bordered>
                <q-card-section class="row items-start no-wrap q-gutter-sm">
                  <q-checkbox
                    :model-value="props.selected"
                    @update:model-value="props.toggleSelection(props.row)"
                    dense
                    color="primary"
                    class="docs-item__check"
                    aria-label="Select document"
                  />

                  <q-icon
                    :name="getFileIcon(props.row.file)"
                    size="26px"
                    class="docs-file-icon q-mt-xs"
                  />

                  <div class="col">
                    <a :href="props.row.file_url" target="_blank" class="docs-file-link">
                      <div class="text-subtitle1 text-weight-bold ellipsis">
                        {{ props.row.title }}
                      </div>
                    </a>
                    <div class="text-caption text-grey-5 q-mt-xs">
                      {{ formatDate(props.row.created_at) }}
                    </div>
                    <div class="text-caption text-grey-5">
                      {{ formatFileSize(props.row.file_size) }}
                      <span v-if="getFileExtension(props.row.file)">
                        • {{ getFileExtension(props.row.file) }}
                      </span>
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </template>
        </q-table>
      </q-card>
    </div>

    <q-dialog v-model="showDeleteDialog" backdrop-filter="blur(4px) saturate(150%)">
      <q-card class="docs-dialog" flat bordered>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Confirm deletion</div>
        </q-card-section>
        <q-card-section class="text-grey-4">
          Are you sure you want to delete {{ selected.length }} document(s)?
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat rounded no-caps label="Cancel" color="primary" v-close-popup />
          <q-btn
            unelevated
            rounded
            no-caps
            color="negative"
            label="Delete"
            @click="deleteSelected"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useQuasar, date, useMeta } from 'quasar';
import { useAuthStore } from '../../../stores/auth-store';
import { useContentapiStore } from '../../../stores/contentapi-store';
import { api } from '../../../boot/axios';

const $q = useQuasar();

useMeta({ title: 'Documents' });

const authStore = useAuthStore();
const contentapiStore = useContentapiStore();

const loading = ref(false);
const selected = ref([]);
const showDeleteDialog = ref(false);
const filter = ref('');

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
const currentUserId = computed(() => Number(userId.value));

const filteredDocuments = computed(() => documents.value.filter(
  (doc) => doc.uploaded_by_user === currentUserId.value
      && doc.collection === 4,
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
    $q.notify({ type: 'negative', message: 'Error deleting documents' });
  } finally {
    loading.value = false;
  }
};

// Factory function to handle file upload with custom headers
// Simplified factory function - only sends collection ID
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

</script>

<style scoped>
.docs-page {
  padding: 0;
}

.docs-wrap {
  max-width: 1200px;
  margin: 0 auto;
  padding: 6px 0 18px;
}

.docs-hero,
.docs-card,
.docs-item,
.docs-dialog {
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.docs-sep {
  opacity: 0.16;
}

.docs-search {
  min-width: 260px;
}

.docs-uploader :deep(.q-uploader__header) {
  background: rgba(255, 255, 255, 0.04);
}

.docs-uploader :deep(.q-uploader__list) {
  background: transparent;
}

.docs-table :deep(.q-table__top),
.docs-table :deep(.q-table__bottom) {
  background: transparent;
}

.docs-table :deep(th),
.docs-table :deep(td) {
  border-color: rgba(255, 255, 255, 0.08);
}

.docs-table :deep(th) {
  color: rgba(255, 255, 255, 0.78);
  font-weight: 700;
  letter-spacing: 0.35px;
}

.docs-table :deep(td) {
  color: rgba(255, 255, 255, 0.86);
}

.docs-file-link {
  color: rgba(255, 255, 255, 0.92);
  text-decoration: none;
}

.docs-file-link:hover {
  text-decoration: underline;
}

.docs-file-icon {
  color: rgba(255, 255, 255, 0.82);
}

.docs-item__check {
  margin-top: 2px;
}

@media (max-width: 599px) {
  .docs-wrap {
    padding-top: 2px;
  }

  .docs-search {
    min-width: 100%;
  }
}
</style>

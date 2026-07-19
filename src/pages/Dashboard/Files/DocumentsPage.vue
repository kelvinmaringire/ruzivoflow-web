<template>
  <q-page class="docs-page">
    <div class="docs-wrap">
      <header class="docs-header">
        <div class="docs-header__copy">
          <h1 class="docs-header__title">Documents</h1>
          <p class="docs-header__lead">
            {{ pageLead }}
          </p>
        </div>

        <div class="docs-header__actions">
          <q-btn
            v-if="!showUpload"
            unelevated
            dense
            rounded
            no-caps
            icon="upload_file"
            label="Upload files"
            class="gt-xs docs-btn-upload"
            @click="openUpload"
          />
          <q-btn
            v-if="!showUpload"
            unelevated
            dense
            round
            icon="upload_file"
            class="lt-sm docs-btn-upload"
            aria-label="Upload files"
            @click="openUpload"
          />

          <q-btn
            v-if="showUpload && hasDocuments"
            flat
            dense
            rounded
            no-caps
            color="grey-4"
            icon="expand_less"
            label="Hide upload"
            class="gt-xs"
            @click="closeUpload"
          />
          <q-btn
            v-if="showUpload && hasDocuments"
            flat
            dense
            round
            color="grey-4"
            icon="expand_less"
            class="lt-sm"
            aria-label="Hide upload"
            @click="closeUpload"
          />
        </div>
      </header>

      <q-slide-transition>
        <section
          v-show="showUpload"
          class="docs-upload"
          :class="{ 'docs-upload--focus': !hasDocuments }"
        >
          <div class="docs-upload__title">
            {{ hasDocuments ? 'Upload files' : 'Start here — upload your first file' }}
          </div>
          <div class="docs-upload__hint">
            Select one or more files. Supported: JSON, CSV, Excel.
          </div>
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
            class="full-width docs-uploader"
          />
        </section>
      </q-slide-transition>

      <section v-if="hasDocuments" class="docs-list">
        <div class="docs-list__bar">
          <div class="docs-list__label">
            <q-checkbox
              dense
              color="primary"
              class="docs-select-page"
              :model-value="allPageSelected"
              :indeterminate="somePageSelected"
              :disable="!pageDocuments.length"
              aria-label="Select all documents on this page"
              @update:model-value="toggleSelectPage"
            >
              <q-tooltip>Select all on this page</q-tooltip>
            </q-checkbox>
            Your documents
            <span class="docs-list__count">{{ filteredDocuments.length }}</span>
            <span v-if="selected.length" class="docs-list__selected">
              • {{ selected.length }} selected
            </span>
          </div>
          <div class="docs-list__toolbar">
            <q-btn
              flat
              outlined
              dense
              rounded
              no-caps
              icon="delete_outline"
              label="Delete selected"
              :disable="!selected.length"
              :loading="deleting"
              class="gt-xs docs-act docs-act--delete"
              @click="confirmDelete"
            />
            <q-btn
              flat
              outlined
              dense
              round
              icon="delete_outline"
              :disable="!selected.length"
              :loading="deleting"
              class="lt-sm docs-act docs-act--delete"
              aria-label="Delete selected"
              @click="confirmDelete"
            />
            <q-input
              v-model="filter"
              dense
              outlined
              debounce="250"
              placeholder="Search…"
              class="docs-search"
            >
              <template #prepend>
                <q-icon name="search" size="18px" />
              </template>
              <template #append>
                <q-icon
                  v-if="filter"
                  name="close"
                  size="18px"
                  class="cursor-pointer"
                  @click="filter = ''"
                />
              </template>
            </q-input>
          </div>
        </div>

        <q-table
          class="docs-table"
          flat
          hide-header
          row-key="id"
          :rows="filteredDocuments"
          :columns="columns"
          :loading="loading"
          selection="multiple"
          v-model:selected="selected"
          v-model:pagination="pagination"
          :selected-rows-label="getSelectedString"
          :filter="filter"
          :filter-method="tableFilterMethod"
          :grid="$q.screen.lt.md"
          :rows-per-page-options="[5, 10, 20, 50]"
          no-data-label="No documents match your search."
          loading-label="Loading documents…"
        >
          <template #body="props">
            <q-tr
              :props="props"
              class="docs-row"
              :class="props.rowIndex % 2 === 0 ? 'docs-row--a' : 'docs-row--b'"
            >
              <q-td key="file" :props="props" class="docs-row__main">
                <div class="docs-row__inner">
                  <q-checkbox
                    v-model="props.selected"
                    dense
                    color="primary"
                    class="docs-row__check"
                    aria-label="Select document"
                  />
                  <q-icon
                    :name="getFileIcon(props.row.file)"
                    size="22px"
                    class="docs-file-icon"
                  />
                  <div class="docs-row__content">
                    <a
                      :href="props.row.file_url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="docs-row__name docs-file-link"
                    >
                      {{ props.row.title }}
                    </a>
                    <div class="docs-row__desc">
                      {{ formatDate(props.row.created_at) }}
                      •
                      {{ formatFileSize(props.row.file_size) }}
                      <span v-if="getFileExtension(props.row.file)">
                        • {{ getFileExtension(props.row.file) }}
                      </span>
                    </div>
                  </div>
                </div>
              </q-td>

              <q-td key="download" :props="props" class="docs-row__actions-cell">
                <div class="docs-actions">
                  <q-btn
                    flat
                    outlined
                    dense
                    no-caps
                    icon="download"
                    label="Download"
                    class="docs-act docs-act--open gt-xs"
                    @click="handleDownload(props.row)"
                  />
                  <q-btn
                    flat
                    outlined
                    dense
                    round
                    icon="download"
                    class="docs-act docs-act--open lt-sm"
                    aria-label="Download"
                    @click="handleDownload(props.row)"
                  >
                    <q-tooltip>Download</q-tooltip>
                  </q-btn>
                </div>
              </q-td>
            </q-tr>
          </template>

          <template #item="props">
            <div class="col-12">
              <article
                class="docs-card-item"
                :class="props.rowIndex % 2 === 0 ? 'docs-row--a' : 'docs-row--b'"
              >
                <div class="docs-card-item__top">
                  <q-checkbox
                    :model-value="props.selected"
                    dense
                    color="primary"
                    aria-label="Select document"
                    @update:model-value="props.toggleSelection(props.row)"
                  />
                  <q-icon
                    :name="getFileIcon(props.row.file)"
                    size="26px"
                    class="docs-file-icon"
                  />
                  <div class="docs-row__content">
                    <a
                      :href="props.row.file_url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="docs-row__name docs-file-link"
                    >
                      {{ props.row.title }}
                    </a>
                    <div class="docs-row__desc">
                      {{ formatDate(props.row.created_at) }}
                    </div>
                    <div class="docs-row__desc">
                      {{ formatFileSize(props.row.file_size) }}
                      <span v-if="getFileExtension(props.row.file)">
                        • {{ getFileExtension(props.row.file) }}
                      </span>
                    </div>
                  </div>
                </div>

                <div class="docs-actions docs-actions--wrap">
                  <q-btn
                    flat
                    outlined
                    dense
                    rounded
                    no-caps
                    icon="download"
                    label="Download"
                    class="docs-act docs-act--open"
                    @click="handleDownload(props.row)"
                  />
                </div>
              </article>
            </div>
          </template>

          <template #no-data>
            <div class="docs-empty-filter">
              No documents match “{{ filter }}”.
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <q-dialog v-model="showDeleteDialog" backdrop-filter="blur(4px) saturate(150%)">
      <q-card class="docs-dialog" flat>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Confirm deletion</div>
        </q-card-section>
        <q-card-section class="text-grey-4">
          Are you sure you want to delete
          <span class="text-negative text-weight-bold">{{ selected.length }}</span>
          document(s)?
        </q-card-section>
        <q-card-actions align="right" class="q-gutter-sm">
          <q-btn flat rounded no-caps label="Cancel" color="grey-4" v-close-popup />
          <q-btn
            unelevated
            rounded
            no-caps
            label="Delete"
            class="docs-act docs-act--delete"
            :loading="deleting"
            @click="deleteSelected"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, nextTick,
} from 'vue';
import { useQuasar, date, useMeta } from 'quasar';
import { downloadDocument } from 'src/utils/documentDownload';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useAuthStore } from '../../../stores/auth-store';
import { useContentapiStore } from '../../../stores/contentapi-store';

defineOptions({ name: 'DocumentsPage' });

const $q = useQuasar();

useMeta({ title: 'Documents' });

const authStore = useAuthStore();
const contentapiStore = useContentapiStore();

const loading = ref(false);
const uploading = ref(false);
const deleting = ref(false);
const selected = ref([]);
const showDeleteDialog = ref(false);
const showUpload = ref(false);
const uploadManuallyToggled = ref(false);
const filter = ref('');
const uploaderRef = ref(null);
const pagination = ref({
  sortBy: 'created_at',
  descending: true,
  page: 1,
  rowsPerPage: 10,
});

const userId = computed(() => authStore.userId);
const documents = computed(() => contentapiStore.documents);
const currentUserId = computed(() => Number(userId.value));

// The table binds :rows directly to this list (see template) rather than to the
// sortBy/descending-driven `searchedDocuments` below — q-table's own sort can only
// resolve a `sortBy` name that matches a defined column, and there is no `created_at`
// column (headers are hidden here), so that pagination default silently no-ops.
// Sort here instead, so newest uploads always render first regardless of that.
const filteredDocuments = computed(() => documents.value
  .filter((doc) => doc.uploaded_by_user === currentUserId.value && doc.collection === 4)
  .sort((a, b) => {
    const at = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bt = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (bt !== at) return bt - at;
    return (b.id || 0) - (a.id || 0);
  }));

const hasDocuments = computed(() => filteredDocuments.value.length > 0);

const pageLead = computed(() => {
  if (!hasDocuments.value) {
    return 'Upload CSV, Excel, or JSON files here, then use them as inputs in your workflows.';
  }
  return 'Your uploaded files for workflows — search, download, or select several to delete.';
});

function syncUploadVisibility() {
  if (uploadManuallyToggled.value && hasDocuments.value) return;
  showUpload.value = !hasDocuments.value;
}

function openUpload() {
  uploadManuallyToggled.value = true;
  showUpload.value = true;
}

function closeUpload() {
  if (!hasDocuments.value) return;
  uploadManuallyToggled.value = true;
  showUpload.value = false;
}

// Single source of truth for "does this document match the search box" — used both
// as q-table's real filter-method (so what's actually rendered matches this) and by
// pageDocuments below (so the "select all on this page" checkbox agrees with what's
// visible instead of maintaining a second, independent filter implementation that can
// drift out of sync with it).
function matchesDocumentSearch(doc, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const title = String(doc.title || '').toLowerCase();
  const file = String(doc.file || '').toLowerCase();
  return title.includes(q) || file.includes(q);
}

function tableFilterMethod(rows, terms) {
  return rows.filter((doc) => matchesDocumentSearch(doc, terms));
}

const searchedDocuments = computed(() => filteredDocuments.value.filter(
  (doc) => matchesDocumentSearch(doc, filter.value),
));

const pageDocuments = computed(() => {
  const rows = searchedDocuments.value;
  const { page, rowsPerPage } = pagination.value;
  if (!rowsPerPage) return rows;
  const start = (page - 1) * rowsPerPage;
  return rows.slice(start, start + rowsPerPage);
});

const allPageSelected = computed(() => {
  const pageRows = pageDocuments.value;
  if (!pageRows.length) return false;
  const selectedIds = new Set(selected.value.map((doc) => doc.id));
  return pageRows.every((doc) => selectedIds.has(doc.id));
});

const somePageSelected = computed(() => {
  const pageRows = pageDocuments.value;
  if (!pageRows.length) return false;
  const selectedIds = new Set(selected.value.map((doc) => doc.id));
  const selectedOnPage = pageRows.filter((doc) => selectedIds.has(doc.id)).length;
  return selectedOnPage > 0 && selectedOnPage < pageRows.length;
});

const columns = [
  {
    name: 'file', required: true, label: 'File', field: 'title', align: 'left', sortable: true,
  },
  {
    name: 'download', label: 'Download', field: 'id', align: 'right', sortable: false,
  },
];

const getSelectedString = () => (
  selected.value.length > 0 ? `${selected.value.length} document(s) selected` : ''
);

function toggleSelectPage(checked) {
  const pageRows = pageDocuments.value;
  const pageIds = new Set(pageRows.map((doc) => doc.id));

  if (checked) {
    const kept = selected.value.filter((doc) => !pageIds.has(doc.id));
    selected.value = [...kept, ...pageRows];
    return;
  }

  selected.value = selected.value.filter((doc) => !pageIds.has(doc.id));
}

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

const onFilesAdded = async (files) => {
  if (!files.length || uploading.value) return;

  uploading.value = true;
  try {
    const { created, errors } = await contentapiStore.uploadDocuments(files, 4);

    if (created.length) {
      $q.notify({
        type: 'positive',
        message: `${created.length} document(s) uploaded successfully`,
      });
      await refreshDocuments();
      uploadManuallyToggled.value = false;
      syncUploadVisibility();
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
  if (!selected.value.length) return;
  showDeleteDialog.value = true;
};

const deleteSelected = async () => {
  if (!selected.value.length) return;

  deleting.value = true;
  const ids = selected.value.map((item) => item.id);

  try {
    await contentapiStore.deleteDocuments(ids);
    $q.notify({ type: 'positive', message: 'Documents deleted successfully' });
    selected.value = [];
    showDeleteDialog.value = false;
    uploadManuallyToggled.value = false;
    syncUploadVisibility();
  } catch {
    $q.notify({ type: 'negative', message: 'Error deleting documents' });
  } finally {
    deleting.value = false;
  }
};

watch(filter, () => {
  pagination.value = { ...pagination.value, page: 1 };
});

watch(hasDocuments, () => {
  if (!hasDocuments.value) {
    uploadManuallyToggled.value = false;
  }
  syncUploadVisibility();
}, { immediate: true });

onMounted(async () => {
  await refreshDocuments();
  uploadManuallyToggled.value = false;
  syncUploadVisibility();
});
</script>

<style scoped>
.docs-page {
  padding: 0;
  min-height: 100%;
  color: #e2e8f0;
}

.docs-wrap {
  max-width: 1100px;
  margin: 0 auto;
  padding: 8px 4px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.docs-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 4px 2px 8px;
}

.docs-header__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.docs-header__title {
  margin: 0;
  font-size: 1.7rem;
  font-weight: 800;
  color: #f1f5f9;
  line-height: 1.15;
}

.docs-header__lead {
  margin: 8px 0 0;
  max-width: 560px;
  color: rgba(226, 232, 240, 0.72);
  font-size: 0.95rem;
  line-height: 1.5;
}

.docs-btn-upload {
  color: #0c4a6e !important;
  background: #38bdf8 !important;
  font-weight: 700;
}

.docs-btn-upload:hover {
  background: #7dd3fc !important;
}

.docs-upload {
  padding: 16px 0 8px;
}

.docs-upload--focus {
  padding: 18px 16px 20px;
  border-radius: 12px;
  background: rgba(56, 189, 248, 0.08);
}

.docs-upload__title {
  font-size: 1.05rem;
  font-weight: 750;
  color: #f1f5f9;
}

.docs-upload__hint {
  margin-top: 4px;
  margin-bottom: 14px;
  color: rgba(226, 232, 240, 0.62);
  font-size: 0.86rem;
  line-height: 1.45;
}

.docs-uploader :deep(.q-uploader__header) {
  background: rgba(15, 23, 42, 0.55);
  color: #e2e8f0;
}

.docs-uploader :deep(.q-uploader__list) {
  background: transparent;
  color: #e2e8f0;
  border-color: rgba(148, 163, 184, 0.2);
}

.docs-uploader {
  border-radius: 12px;
  border-color: rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.35);
}

.docs-list {
  margin-top: 4px;
}

.docs-list__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 4px 2px 12px;
}

.docs-list__label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.95rem;
  font-weight: 750;
  color: #e2e8f0;
}

.docs-select-page {
  margin-right: 2px;
}

.docs-list__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.14);
}

.docs-list__selected {
  font-size: 0.8rem;
  font-weight: 600;
  color: rgba(226, 232, 240, 0.62);
}

.docs-list__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.docs-search {
  min-width: 220px;
  max-width: 280px;
}

.docs-table {
  background: transparent;
}

.docs-table :deep(.q-table__top),
.docs-table :deep(.q-table__bottom) {
  background: transparent;
  border: none;
  color: #94a3b8;
}

.docs-table :deep(.q-table__bottom) {
  padding: 12px 4px;
}

.docs-table :deep(tbody td) {
  border: none;
}

.docs-table :deep(tbody tr + tr td) {
  border: none;
}

.docs-table :deep(.q-table__grid-content) {
  padding: 0;
  gap: 0;
}

.docs-table :deep(table) {
  border-collapse: separate;
  border-spacing: 0 8px;
}

.docs-row--a :deep(td),
.docs-card-item.docs-row--a {
  background: rgba(56, 189, 248, 0.12);
}

.docs-row--b :deep(td),
.docs-card-item.docs-row--b {
  background: rgba(15, 23, 42, 0.72);
}

.docs-row:hover :deep(td),
.docs-card-item:hover {
  filter: brightness(1.1);
}

.docs-row__main {
  width: 75%;
  max-width: 75%;
  padding: 16px 18px !important;
  vertical-align: middle;
  border-radius: 12px 0 0 12px;
}

.docs-row__inner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.docs-row__check {
  flex-shrink: 0;
  margin-top: 2px;
}

.docs-row__actions-cell {
  width: 25%;
  padding: 12px 14px !important;
  vertical-align: middle;
  border-radius: 0 12px 12px 0;
}

.docs-row__content {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.docs-row__name {
  display: block;
  font-size: 1rem;
  font-weight: 750;
  color: #f8fafc;
}

.docs-row__desc {
  margin-top: 4px;
  width: 100%;
  max-width: 100%;
  color: rgba(226, 232, 240, 0.68);
  font-size: 0.86rem;
  line-height: 1.45;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.docs-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
}

.docs-actions--wrap {
  justify-content: flex-start;
  margin-top: 12px;
}

.docs-act {
  font-weight: 700;
  letter-spacing: 0.15px;
  min-height: 32px;
}

.docs-act--open {
  color: #4ade80 !important;
  background: transparent !important;
  border-color: #4ade80 !important;
}

.docs-act--open:hover {
  color: #86efac !important;
  background: rgba(74, 222, 128, 0.12) !important;
  border-color: #86efac !important;
}

.docs-act--view {
  color: #38bdf8 !important;
  background: transparent !important;
  border-color: #38bdf8 !important;
}

.docs-act--view:hover {
  color: #7dd3fc !important;
  background: rgba(56, 189, 248, 0.12) !important;
  border-color: #7dd3fc !important;
}

.docs-act--delete {
  color: #f87171 !important;
  background: transparent !important;
  border-color: #f87171 !important;
}

.docs-act--delete:hover {
  color: #fca5a5 !important;
  background: rgba(248, 113, 113, 0.12) !important;
  border-color: #fca5a5 !important;
}

.docs-file-link {
  color: #f8fafc;
  text-decoration: none;
}

.docs-file-link:hover {
  text-decoration: underline;
  color: #7dd3fc;
}

.docs-file-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: rgba(226, 232, 240, 0.82);
}

.docs-card-item {
  padding: 16px;
  border-radius: 12px;
  margin-bottom: 8px;
}

.docs-card-item__top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.docs-empty-filter {
  padding: 28px 16px;
  text-align: center;
  color: rgba(226, 232, 240, 0.55);
}

.docs-dialog {
  min-width: min(420px, 92vw);
  color: #e2e8f0;
  background: #1e293b;
  border-radius: 14px;
}

.docs-search :deep(.q-field__native),
.docs-search :deep(.q-field__prefix),
.docs-search :deep(.q-field__suffix),
.docs-search :deep(.q-field__input) {
  color: #e2e8f0;
}

@media (max-width: 599px) {
  .docs-search {
    min-width: 100%;
    max-width: 100%;
  }
}
</style>

<template>
  <div class="editor-node-panel text-loader-node-container">
    <!-- File picker -->
    <div class="row items-center q-gutter-sm q-mb-sm">
      <q-input
        v-model="selectedFileName"
        label="Text, PDF or Word file"
        readonly
        filled
        dense
        class="col"
        placeholder="Select a document"
      >
        <template #prepend>
          <q-icon
            :name="selectedFile ? getFileIcon(selectedFile.file) : 'mdi-file-document-outline'"
          />
        </template>
        <template #append>
          <q-btn
            v-if="selectedFile"
            flat
            dense
            round
            icon="close"
            size="sm"
            @click="clearSelection"
          />
        </template>
      </q-input>

      <q-btn
        color="primary"
        label="Select File"
        icon="folder"
        dense
        unelevated
        @click="showFileDialog = true"
      />

      <q-btn
        color="positive"
        label="Load Text"
        icon="send"
        dense
        unelevated
        :disable="!selectedFile"
        :loading="applying"
        @click="handleApply"
      />
    </div>

    <!-- How the document is cut into rows -->
    <div class="row q-col-gutter-sm q-mb-sm">
      <div class="col-12 col-sm-6">
        <q-select
          v-model="formData.split_mode"
          :options="SPLIT_MODE_OPTIONS"
          label="Split into"
          emit-value
          map-options
          filled
          dense
        >
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section>
                <q-item-label>{{ scope.opt.label }}</q-item-label>
                <q-item-label caption>{{ scope.opt.description }}</q-item-label>
              </q-item-section>
            </q-item>
          </template>
        </q-select>
      </div>
      <div class="col-12 col-sm-6 row items-center">
        <div class="text-caption editor-node-intro__text">{{ splitModeHint }}</div>
      </div>
    </div>

    <!-- Chunking is the only mode with numbers to set -->
    <div v-if="formData.split_mode === 'chunk'" class="row q-col-gutter-sm q-mb-sm">
      <div class="col-6">
        <q-input
          v-model.number="formData.chunk_size"
          type="number"
          label="Chunk size (characters)"
          filled
          dense
          :min="MIN_CHUNK_SIZE"
          :max="MAX_CHUNK_SIZE"
          :error="chunkSizeError !== null"
          :error-message="chunkSizeError"
        />
      </div>
      <div class="col-6">
        <q-input
          v-model.number="formData.chunk_overlap"
          type="number"
          label="Overlap (characters)"
          filled
          dense
          :min="0"
          :error="chunkOverlapError !== null"
          :error-message="chunkOverlapError"
        />
      </div>
    </div>

    <div class="row q-gutter-md q-mb-sm">
      <q-toggle
        v-model="formData.strip_whitespace"
        label="Trim whitespace"
        dense
        size="sm"
      />
      <q-toggle
        v-model="formData.drop_empty_segments"
        label="Drop blank segments"
        dense
        size="sm"
      />
    </div>

    <!-- Selected file metadata -->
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

    <!-- File picker dialog -->
    <q-dialog v-model="showFileDialog" maximized>
      <q-card dark class="file-picker-dialog editor-node-dialog-card">
        <q-card-section class="row items-center file-picker-dialog__header">
          <div class="file-picker-dialog__title">Select or Upload a Document</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section class="file-picker-dialog__body">
          <div class="file-picker-dialog__section">
            <div class="file-picker-dialog__section-title">Upload new file</div>
            <q-uploader
              label="Drop a .txt, .md, .pdf or .docx file here or browse"
              auto-upload
              :accept="UPLOAD_ACCEPT"
              field-name="file"
              :factory="factoryFn"
              flat
              dark
              class="full-width"
              @uploaded="handleUploadSuccess"
              @failed="handleUploadError"
            />
          </div>

          <div class="file-picker-dialog__section">
            <DocumentFilePickerList
              v-model="dialogSelectedFile"
              :files="textFiles"
              :loading="loading"
              :visible="showFileDialog"
              :promote-file-id="promotedFileId"
              empty-message="No text, PDF or Word files found. Upload one to get started."
              :get-file-icon="getFileIcon"
              :format-date="formatDate"
              :format-file-size="formatFileSize"
              @confirm="confirmFileSelection"
            />
          </div>
        </q-card-section>

        <q-card-actions align="right" class="file-picker-dialog__actions">
          <q-btn flat no-caps label="Cancel" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <PlotlyTablePreview
      ref="tablePreviewRef"
      class="q-mt-sm"
      title="Text preview"
      :response-data="nodeItem?.response_data"
      :loading="previewRefreshing || applying"
      show-row-toggle
      v-model:preview-max-rows="previewMaxRows"
      :toggle-disabled="previewRefreshing || applying"
    />

    <div v-if="textStats" class="stats-container q-mt-sm">
      <q-list dense bordered separator dark>
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">Document statistics</q-item-label>
            <q-item-label caption>{{ loadedSummary }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Segments</q-item-label>
            <q-item-label>{{ textStats.segments }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Words</q-item-label>
            <q-item-label>{{ formatNumber(textStats.words) }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Characters</q-item-label>
            <q-item-label>{{ formatNumber(textStats.characters) }}</q-item-label>
          </q-item-section>
          <q-item-section v-if="textStats.pages > 1">
            <q-item-label caption>Pages</q-item-label>
            <q-item-label>{{ textStats.pages }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="textStats.longest_segment">
          <q-item-section>
            <q-item-label caption>Longest segment</q-item-label>
            <q-item-label>{{ formatNumber(textStats.longest_segment) }} characters</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </div>

    <!--
      The table above answers "what will the next node receive" — it shortens
      every cell and shows five rows, so it cannot also answer "what does this
      document actually say". That is what this reader is for.
    -->
    <div v-if="textPreview" class="q-mt-md">
      <div class="row items-center q-mb-xs">
        <div class="text-subtitle2">Extracted text</div>
        <q-space />
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          icon="content_copy"
          label="Copy"
          @click="copyExtractedText"
        />
      </div>
      <div class="response-body-container">
        <pre class="response-body-pretty">{{ textPreview.text }}</pre>
      </div>
      <div class="text-caption q-mt-xs">{{ extractCaption }}</div>
    </div>

    <div
      v-else-if="!hasTablePreview && !textStats"
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon name="text_snippet" size="2.5em" class="q-mb-sm" />
      <div class="text-body2">
        Select a text, PDF or Word file and click <b>Load Text</b> to turn it into a
        table of text segments the rest of the workflow can read.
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
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import DocumentFilePickerList from 'src/components/Files/DocumentFilePickerList.vue';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  normalizePreviewRows,
  readMaxRowsFromFormData,
  readPreviewMaxRowsFromFormData,
  hasTablePreviewData,
} from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'TextLoaderNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/**
 * Extensions the backend node can read (SUPPORTED_EXTENSIONS in
 * node_editor/utils/text_ai/text_loader.py). `.md` is deliberately absent from
 * UPLOAD_ACCEPT: Wagtail's WAGTAILDOCS_EXTENSIONS does not allow uploading one,
 * so offering it in the uploader would only produce a rejected upload. An `.md`
 * file already in Documents still loads fine, which is why it stays here.
 */
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'pdf', 'docx']);
const UPLOAD_ACCEPT = '.txt,.pdf,.docx';

/** Wagtail collection holding user workflow uploads (same one the readers use). */
const DOCUMENTS_COLLECTION_ID = 4;

/** Mirrors SPLIT_MODES / the clamps in the backend node. */
const SPLIT_MODE_OPTIONS = [
  {
    value: 'document',
    label: 'Whole document',
    description: 'One row holding all of the text.',
  },
  {
    value: 'page',
    label: 'Page',
    description: 'One row per PDF page (other formats have a single page).',
  },
  {
    value: 'paragraph',
    label: 'Paragraph',
    description: 'One row per blank-line-separated block.',
  },
  {
    value: 'chunk',
    label: 'Fixed-size chunk',
    description: 'Equal-length character windows with overlap.',
  },
];
const MIN_CHUNK_SIZE = 50;
const MAX_CHUNK_SIZE = 20000;

const DEFAULTS = {
  split_mode: 'document',
  chunk_size: 1000,
  chunk_overlap: 100,
  strip_whitespace: true,
  drop_empty_segments: true,
};

const $q = useQuasar();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();
const authStore = useAuthStore();

const showFileDialog = ref(false);
const selectedFile = ref(null);
const dialogSelectedFile = ref(null);
const promotedFileId = ref(null);
const selectedFileName = ref('');
const loading = ref(false);
const applying = ref(false);
const previewRefreshing = ref(false);
const previewMaxRows = ref(5);
const tablePreviewRef = ref(null);
let skipPreviewRefresh = false;

const formData = ref({
  file_id: null,
  node_item_id: props.nodeItemId,
  preview_max_rows: 5,
  max_rows: null,
  ...DEFAULTS,
});

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const hasTablePreview = computed(() => hasTablePreviewData(nodeItem.value?.response_data));
const textStats = computed(() => nodeItem.value?.response_data?.text_stats || null);

/** The document as prose. Absent on a node loaded before this panel had a reader. */
const textPreview = computed(() => {
  const preview = nodeItem.value?.response_data?.text_preview;
  return preview?.text ? preview : null;
});

const extractCaption = computed(() => {
  const preview = textPreview.value;
  if (!preview) return '';
  const total = formatNumber(preview.characters);
  return preview.truncated
    ? `Showing the first ${formatNumber(preview.text.length)} of ${total} characters. `
      + 'The full text is what the next node receives.'
    : `The whole document, ${total} characters.`;
});

const loadedSummary = computed(() => {
  const response = nodeItem.value?.response_data;
  if (!response) return '';
  const mode = SPLIT_MODE_OPTIONS.find((o) => o.value === response.split_mode);
  const parts = [response.file_name, (response.file_type || '').toUpperCase()]
    .filter(Boolean);
  if (mode) parts.push(`split by ${mode.label.toLowerCase()}`);
  return parts.join(' · ');
});

const splitModeHint = computed(() => (
  SPLIT_MODE_OPTIONS.find((o) => o.value === formData.value.split_mode)?.description || ''
));

/**
 * Both clamps the backend applies, surfaced before Apply rather than after:
 * silently correcting a number the user typed is how a chunk_size of 10 comes
 * back as 50 with no explanation.
 */
const chunkSizeError = computed(() => {
  const size = Number(formData.value.chunk_size);
  if (!Number.isFinite(size)) return 'Enter a number.';
  if (size < MIN_CHUNK_SIZE) return `Raised to ${MIN_CHUNK_SIZE} when loaded.`;
  if (size > MAX_CHUNK_SIZE) return `Lowered to ${MAX_CHUNK_SIZE} when loaded.`;
  return null;
});

const chunkOverlapError = computed(() => {
  const overlap = Number(formData.value.chunk_overlap);
  const size = Number(formData.value.chunk_size);
  if (!Number.isFinite(overlap)) return 'Enter a number.';
  if (overlap < 0) return 'Raised to 0 when loaded.';
  if (Number.isFinite(size) && overlap >= size) {
    return 'Must be smaller than the chunk size, or chunks would never advance.';
  }
  return null;
});

const documents = computed(() => contentapiStore.documents);
const currentUserId = computed(() => Number(authStore.userId));

function getFileExtension(fileUrl) {
  if (!fileUrl) return '';
  const parts = String(fileUrl).split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

const textFiles = computed(() => documents.value.filter(
  (doc) => doc.uploaded_by_user === currentUserId.value
    && doc.collection === DOCUMENTS_COLLECTION_ID
    && TEXT_EXTENSIONS.has(getFileExtension(doc.file)),
));

const FILE_ICONS = {
  pdf: 'mdi-file-pdf-box',
  docx: 'mdi-file-word',
  txt: 'mdi-file-document-outline',
  md: 'mdi-language-markdown',
};

function getFileIcon(fileUrl) {
  return FILE_ICONS[getFileExtension(fileUrl)] || 'mdi-file-document-outline';
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return date.formatDate(dateStr, 'MMM DD, YYYY HH:mm');
}

function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
}

/**
 * A number the user actually typed, or `fallback` when the field is empty.
 * `Number('')` and `Number(null)` are both 0, so a plain Number.isFinite check
 * would read a cleared overlap box as a deliberate zero overlap.
 */
function numberOr(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function syncFormDataFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.file_id) {
    formData.value.file_id = fd.file_id;
  }
  Object.keys(DEFAULTS).forEach((key) => {
    if (fd[key] !== undefined && fd[key] !== null) {
      formData.value[key] = fd[key];
    }
  });
  const maxRows = readMaxRowsFromFormData(fd);
  if (maxRows != null) {
    formData.value.max_rows = maxRows;
  }
  const previewRows = readPreviewMaxRowsFromFormData(fd);
  if (previewRows == null) return;
  skipPreviewRefresh = true;
  previewMaxRows.value = previewRows;
  formData.value.preview_max_rows = previewRows;
  skipPreviewRefresh = false;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFormDataFromNode(fd),
  { immediate: true },
);

watch(selectedFile, (file) => {
  formData.value.file_id = file?.id ?? null;
  selectedFileName.value = file?.title ?? '';
});

watch(
  () => [nodeItem.value?.formData?.file_id, textFiles.value.length],
  ([fileId]) => {
    if (!fileId || textFiles.value.length === 0) return;
    const file = textFiles.value.find((f) => f.id === fileId);
    if (file && selectedFile.value?.id !== file.id) {
      selectedFile.value = file;
    }
  },
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    file_id: formData.value.file_id,
    node_item_id: props.nodeItemId,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
    split_mode: formData.value.split_mode || DEFAULTS.split_mode,
    strip_whitespace: !!formData.value.strip_whitespace,
    drop_empty_segments: !!formData.value.drop_empty_segments,
  };
  if (formData.value.max_rows != null) {
    payload.max_rows = formData.value.max_rows;
  }
  // Chunk numbers only travel with the mode that reads them, so switching back
  // to `document` doesn't leave a stale chunk_size in the stored formData for
  // Save Code and the AI Assistant to read as configuration that matters.
  if (payload.split_mode === 'chunk') {
    payload.chunk_size = numberOr(formData.value.chunk_size, DEFAULTS.chunk_size);
    payload.chunk_overlap = numberOr(formData.value.chunk_overlap, DEFAULTS.chunk_overlap);
  }
  return payload;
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

function clearSelection() {
  selectedFile.value = null;
  dialogSelectedFile.value = null;
  formData.value.file_id = null;
  selectedFileName.value = '';
}

function confirmFileSelection(file) {
  selectedFile.value = file;
  showFileDialog.value = false;
}

const factoryFn = () => ({
  url: `${api.defaults.baseURL}api/content_api/documents/`,
  method: 'POST',
  fieldName: 'file',
  formFields: [
    { name: 'collection', value: DOCUMENTS_COLLECTION_ID },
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

function handleUploadSuccess(info) {
  $q.notify({ type: 'positive', message: 'File uploaded successfully' });
  const uploaded = parseUploadedDocument(info);
  if (uploaded?.id != null) {
    const doc = {
      ...uploaded,
      collection: uploaded.collection ?? DOCUMENTS_COLLECTION_ID,
      uploaded_by_user: uploaded.uploaded_by_user ?? currentUserId.value,
    };
    contentapiStore.prependDocument(doc);
    promotedFileId.value = doc.id;
    dialogSelectedFile.value = doc;
  }
  refreshDocuments().then(() => {
    const uploadedFileId = uploaded?.id;
    if (!uploadedFileId) return;
    const newFile = textFiles.value.find((f) => f.id === uploadedFileId);
    if (newFile) dialogSelectedFile.value = newFile;
  });
}

function handleUploadError() {
  $q.notify({ type: 'negative', message: 'Upload failed. Please try again.' });
}

async function renderTablePreview() {
  if (tablePreviewRef.value?.hasPlotlyTable) {
    await tablePreviewRef.value.renderPlot();
  }
}

async function refreshPreview() {
  if (!nodeItem.value || !formData.value.file_id) return;

  previewRefreshing.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to refresh text preview' });
  } finally {
    previewRefreshing.value = false;
  }
}

watch(previewMaxRows, async (value) => {
  if (skipPreviewRefresh) return;
  formData.value.preview_max_rows = normalizePreviewRows(value);
  if (!formData.value.file_id || !nodeItem.value?.response_data) return;
  await refreshPreview();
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
    await renderTablePreview();
    $q.notify({ type: 'positive', message: 'Text loaded successfully' });
  } catch (err) {
    // The node's failures are specific and actionable — a password-protected
    // PDF, a scan with no text layer, a .doc saved with the wrong extension —
    // so the real message is worth more here than a generic "failed to load".
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to load text',
      timeout: 8000,
    });
  } finally {
    applying.value = false;
  }
}

async function copyExtractedText() {
  const text = textPreview.value?.text;
  if (!text) return;
  try {
    if (!navigator?.clipboard?.writeText) throw new Error('Clipboard API unavailable');
    await navigator.clipboard.writeText(text);
    $q.notify({ type: 'positive', message: 'Extracted text copied to clipboard' });
  } catch {
    $q.notify({ type: 'negative', message: 'Could not copy to clipboard' });
  }
}

onMounted(refreshDocuments);

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    clearSelection();
    Object.assign(formData.value, DEFAULTS);
    previewMaxRows.value = 5;
    formData.value.preview_max_rows = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({ clearConfiguration, buildFormPayload });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.file-picker-dialog {
  min-width: 600px;
  max-width: 800px;
}
</style>

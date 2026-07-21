<template>
  <div class="editor-node-panel save-file-node-container">
    <div
      v-if="!hasUpstreamConnection"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a table from an earlier step (Read CSV / Excel / JSON, Filter,
        Cleaning, Aggregation, or similar) before choosing an export format.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="save_alt"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Export the connected dataset to a downloadable file. Choose a format, set a
          file name, then press <strong>Apply save</strong>. Download locally or save a copy to
          Documents (same library as Read CSV / Excel / JSON).
        </p>
      </div>

      <!-- Format selector + Apply -->
    <div class="save-format-section q-mb-sm">
      <div class="save-format-section__header row items-start no-wrap q-mb-sm">
        <div class="save-format-section__step">1</div>
        <div class="col">
          <div class="save-format-section__title">Choose export format</div>
          <div class="save-format-section__subtitle">
            <template v-if="selectedFormat">
              Selected: <strong>{{ selectedFormatLabel }}</strong>
            </template>
            <template v-else>
              Click one of the options below
            </template>
          </div>
        </div>
      </div>

      <div
        class="save-format-options row q-col-gutter-sm"
        :class="{ 'save-format-options--pick-one': !selectedFormat }"
        role="radiogroup"
        aria-label="Export format"
      >
        <div
          v-for="option in formatOptions"
          :key="option.value"
          class="col"
        >
          <label
            class="save-format-option"
            :class="{ 'save-format-option--selected': selectedFormat === option.value }"
            :title="`Select ${option.label} export`"
          >
            <input
              v-model="selectedFormat"
              class="save-format-option__input"
              type="radio"
              name="save-file-format"
              :value="option.value"
              :aria-label="`Export as ${option.label}`"
            >
            <span
              class="save-format-option__indicator"
              aria-hidden="true"
            >
              <q-icon
                :name="selectedFormat === option.value ? 'check_circle' : 'radio_button_unchecked'"
                size="1rem"
              />
            </span>
            <q-icon
              :name="option.icon"
              size="1.6rem"
              class="save-format-option__icon"
            />
            <span class="save-format-option__label">{{ option.label }}</span>
            <span class="save-format-option__hint">{{ option.hint }}</span>
            <span
              v-if="selectedFormat !== option.value"
              class="save-format-option__cta"
            >
              Click to select
            </span>
            <span
              v-else
              class="save-format-option__cta save-format-option__cta--selected"
            >
              Selected
            </span>
          </label>
        </div>
      </div>

      <div class="save-format-section__filename q-mt-md">
        <q-input
          v-model="fileName"
          label="File name"
          dense
          filled
          dark
          clearable
          :hint="fileNameHint"
          persistent-hint
        >
          <template #prepend>
            <q-icon name="drive_file_rename_outline" />
          </template>
        </q-input>
      </div>

      <div class="save-format-section__footer row items-center justify-between q-mt-md">
        <div class="save-format-section__send-hint row items-center no-wrap">
          <div class="save-format-section__step save-format-section__step--inline q-mr-sm">
            2
          </div>
          <span
            v-if="!selectedFormat"
            class="text-caption save-format-section__send-hint-text"
          >
            Select a format above to enable export
          </span>
          <span
            v-else
            class="text-caption text-positive save-format-section__send-hint-text--ready"
          >
            Ready to export as {{ selectedFormatLabel }}
          </span>
        </div>

        <q-btn
          color="positive"
          label="Apply save"
          icon="send"
          :disable="!selectedFormat"
          @click="handleApply"
          dense
          unelevated
          :loading="applying"
        >
          <q-tooltip v-if="!selectedFormat">
            Choose CSV, JSON, or Excel first
          </q-tooltip>
        </q-btn>
      </div>
    </div>

    <div class="save-file-results q-mt-md">
      <div
        v-if="downloadUrl"
        class="save-file-results__actions row items-center q-gutter-sm q-mb-sm"
      >
        <q-btn
          color="primary"
          icon="download"
          label="Download file"
          unelevated
          dense
          :loading="downloading"
          @click="handleDownload"
        />
        <q-btn
          color="secondary"
          icon="cloud_upload"
          label="Save to Documents"
          outline
          dense
          :loading="uploadingToDocuments"
          @click="handleSaveToDocuments"
        >
          <q-tooltip>
            Upload to your Documents library (Ruzivoflow collection)
          </q-tooltip>
        </q-btn>
        <q-chip
          v-if="fileId"
          dense
          size="sm"
          color="positive"
          text-color="white"
          icon="check_circle"
        >
          In Documents
        </q-chip>
      </div>

      <PlotlyTablePreview
        v-if="hasTablePreview"
        panel-key="save-file-result"
        title="Export preview"
        :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="applying"
        :loading="applying"
      />
      <div
        v-else
        class="editor-node-placeholder save-file-results__empty"
      >
        <q-icon
          name="table_chart"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          After you apply, an export preview and download link will appear here.
        </div>
      </div>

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
  </div>
</template>

<script setup>
import {
  ref, computed, watch,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useContentapiStore } from 'src/stores/contentapi-store';
import { api } from 'src/boot/axios';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'SaveFileNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const DATA_DOCUMENTS_COLLECTION_ID = 4;

const FORMAT_EXTENSIONS = {
  csv: '.csv',
  json: '.json',
  excel: '.xlsx',
};

const FORMAT_MIME_TYPES = {
  csv: 'text/csv',
  json: 'application/json',
  excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const formatOptions = [
  {
    label: 'CSV', value: 'csv', icon: 'mdi-file-delimited', hint: 'Comma-separated',
  },
  {
    label: 'JSON', value: 'json', icon: 'mdi-code-json', hint: 'Structured data',
  },
  {
    label: 'Excel', value: 'excel', icon: 'mdi-file-excel', hint: 'Workbook (.xlsx)',
  },
];

const SUPPORTED_FORMATS = formatOptions.map((option) => option.value);

const $q = useQuasar();
const editorStore = useEditorStore();
const contentapiStore = useContentapiStore();

const selectedFormat = ref('');
const fileName = ref('');
const applying = ref(false);
const downloading = ref(false);
const uploadingToDocuments = ref(false);

const selectedFormatLabel = computed(() => (
  formatOptions.find((option) => option.value === selectedFormat.value)?.label ?? ''
));

const selectedFormatExtension = computed(
  () => FORMAT_EXTENSIONS[selectedFormat.value] ?? '',
);

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const hasUpstreamConnection = computed(() => Boolean(incomingConnection.value?.sourceId));

const fileId = computed(() => nodeItem.value?.response_data?.file_id ?? null);

function resolveApiUrl(url) {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  const base = api.defaults.baseURL.replace(/\/$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${base}${path}`;
}

function sanitizeFileStem(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  let stem = raw;
  Object.values(FORMAT_EXTENSIONS).forEach((ext) => {
    if (stem.toLowerCase().endsWith(ext)) {
      stem = stem.slice(0, -ext.length);
    }
  });
  return stem.replace(/[^\w.\- ]+/g, '').replace(/\.+$/, '').trim();
}

function resolveFileStem() {
  const custom = sanitizeFileStem(fileName.value);
  if (custom) return custom;
  const fromResponse = sanitizeFileStem(nodeItem.value?.response_data?.file_name)
    || sanitizeFileStem(nodeItem.value?.response_data?.file_title);
  if (fromResponse) return fromResponse;
  return sanitizeFileStem(nodeItem.value?.name)
    || sanitizeFileStem(nodeItem.value?.html_id)
    || 'export';
}

function buildExportFilename() {
  const ext = selectedFormatExtension.value
    || FORMAT_EXTENSIONS[nodeItem.value?.formData?.format?.toLowerCase()]
    || '';
  return `${resolveFileStem()}${ext || ''}`;
}

const fileNameHint = computed(() => {
  const stem = resolveFileStem();
  const ext = selectedFormatExtension.value || '.ext';
  return stem ? `Saved as ${stem}${ext}` : `Defaults to node id${ext}`;
});

const downloadUrl = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return null;

  const directUrl = rd.file_url;
  if (directUrl) return resolveApiUrl(directUrl);

  const id = rd.file_id;
  if (id && contentapiStore.documents?.length) {
    const doc = contentapiStore.documents.find((d) => d.id === id);
    if (doc?.file_url) return doc.file_url;
    if (doc?.file) return resolveApiUrl(doc.file);
  }

  if (id) {
    return resolveApiUrl(`/api/content_api/documents/${id}/`);
  }

  return null;
});

async function fetchExportBlob() {
  if (!downloadUrl.value) {
    throw new Error('Export file is not available yet.');
  }
  const { data: blob } = await api.get(downloadUrl.value, { responseType: 'blob' });
  return blob;
}

function buildFormPayload() {
  const format = (
    selectedFormat.value
    || nodeItem.value?.formData?.format
    || ''
  ).toLowerCase().trim();

  return {
    node_item_id: nodeItem.value.id,
    format,
    file_name: resolveFileStem(),
  };
}

async function persistFormData() {
  if (!nodeItem.value) {
    throw new Error('Node is not available.');
  }

  const payload = buildFormPayload();
  if (!SUPPORTED_FORMATS.includes(payload.format)) {
    throw new Error('Choose a valid export format first.');
  }

  nodeItem.value.formData = payload;
  await editorStore.editNodeItemFormData(nodeItem.value);
  fileName.value = payload.file_name;
}

function syncFormStateFromNode(formData) {
  if (!formData || typeof formData !== 'object') return;
  if (formData.format && SUPPORTED_FORMATS.includes(formData.format.toLowerCase())) {
    selectedFormat.value = formData.format.toLowerCase();
  }
  if (formData.file_name != null && String(formData.file_name).trim()) {
    fileName.value = String(formData.file_name);
  }
}

watch(
  () => nodeItem.value?.formData,
  (formData) => syncFormStateFromNode(formData),
  { immediate: true },
);

watch(
  fileId,
  async (id) => {
    if (id) {
      await contentapiStore.fetchDocuments();
    }
  },
  { immediate: true },
);

const hasTablePreview = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

async function handleDownload() {
  if (!downloadUrl.value || downloading.value) return;
  downloading.value = true;
  try {
    await persistFormData();
    const blob = await fetchExportBlob();
    const filename = buildExportFilename();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to download file',
    });
  } finally {
    downloading.value = false;
  }
}

async function handleSaveToDocuments() {
  if (!downloadUrl.value || uploadingToDocuments.value) return;
  uploadingToDocuments.value = true;
  try {
    await persistFormData();
    const blob = await fetchExportBlob();
    const filename = buildExportFilename();
    const format = selectedFormat.value || nodeItem.value?.formData?.format || 'csv';
    const file = new File(
      [blob],
      filename,
      { type: blob.type || FORMAT_MIME_TYPES[format] || 'application/octet-stream' },
    );
    const { created, errors } = await contentapiStore.uploadDocuments(
      [file],
      DATA_DOCUMENTS_COLLECTION_ID,
    );
    if (created.length) {
      await contentapiStore.fetchDocuments();
      $q.notify({
        type: 'positive',
        message: `"${filename}" saved to Documents`,
      });
    }
    if (errors.length) {
      $q.notify({
        type: 'warning',
        message: 'Could not save file to Documents',
        caption: errors.map((entry) => entry.file).join(', '),
      });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to save to Documents',
    });
  } finally {
    uploadingToDocuments.value = false;
  }
}

async function handleApply() {
  const format = selectedFormat.value.toLowerCase().trim();
  if (!SUPPORTED_FORMATS.includes(format)) {
    $q.notify({ type: 'warning', message: 'Format must be csv, json, or excel' });
    return;
  }

  applying.value = true;
  try {
    await persistFormData();
    $q.notify({ type: 'positive', message: 'Save applied successfully' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to apply save',
    });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    selectedFormat.value = '';
    fileName.value = '';
  },
  buildFormPayload: () => ({
    node_item_id: nodeItem.value.id,
    format: '',
    file_name: '',
  }),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.save-format-section {
  padding: 12px;
  border: 1px solid var(--enp-border-soft);
  border-radius: var(--enp-radius-sm);
  background: var(--enp-surface-2);
}

.save-format-section__step {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.5rem;
  height: 1.5rem;
  margin-right: 10px;
  border-radius: 999px;
  background: var(--enp-accent-soft);
  color: var(--enp-accent);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1;

  &--inline {
    margin-right: 0;
  }
}

.save-format-section__title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--enp-text);
  line-height: 1.3;
}

.save-format-section__subtitle {
  margin-top: 2px;
  font-size: 0.75rem;
  color: var(--enp-text-muted);
  line-height: 1.3;
}

.save-format-section__send-hint-text {
  margin-left: 6px;
  color: var(--enp-text-muted);

  &--ready {
    margin-left: 6px;
    color: inherit;
  }
}

.save-format-options--pick-one .save-format-option:not(.save-format-option--selected) {
  border-style: dashed;
  animation: save-format-pulse 2.4s ease-in-out infinite;
}

@keyframes save-format-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(56, 189, 248, 0);
  }

  50% {
    box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.18);
  }
}

.save-format-option {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 108px;
  padding: 14px 8px 10px;
  border: 1px solid var(--enp-border-soft);
  border-radius: var(--enp-radius-sm);
  background: rgba(15, 23, 42, 0.55);
  cursor: pointer;
  text-align: center;
  user-select: none;
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease;

  &:hover {
    border-color: var(--enp-accent);
    background: var(--enp-accent-soft);
    transform: translateY(-1px);

    .save-format-option__cta:not(.save-format-option__cta--selected) {
      color: var(--enp-accent);
    }
  }

  &:focus-within {
    outline: 2px solid rgba(56, 189, 248, 0.45);
    outline-offset: 2px;
  }

  &--selected {
    border-style: solid;
    border-color: var(--enp-accent);
    background: var(--enp-accent-soft);
    box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
    animation: none;
  }

  &__input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
    pointer-events: none;
  }

  &__indicator {
    position: absolute;
    top: 8px;
    right: 8px;
    color: var(--enp-text-muted);
  }

  &--selected &__indicator {
    color: var(--enp-accent);
  }

  &__icon {
    color: var(--enp-accent);
  }

  &__label {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--enp-text);
    line-height: 1.2;
  }

  &__hint {
    font-size: 0.68rem;
    color: var(--enp-text-muted);
    line-height: 1.2;
  }

  &__cta {
    margin-top: 2px;
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: rgba(148, 163, 184, 0.95);
    line-height: 1.2;
    transition: color 0.18s ease;

    &--selected {
      color: var(--enp-accent);
    }
  }
}

@media (max-width: 599px) {
  .save-format-section__footer {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .save-format-section__send-hint {
    justify-content: center;
  }
}

.save-file-results {
  padding-top: 14px;
  border-top: 1px solid var(--enp-border-soft);
}

.save-file-results__actions {
  flex-wrap: wrap;
}

.save-file-results__empty {
  flex: 0 0 auto;
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}
</style>

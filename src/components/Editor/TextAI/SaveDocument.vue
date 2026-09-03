<template>
  <div class="editor-node-panel save-document-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon name="link_off" size="3em" class="q-mb-md" />
      <div class="text-body1">
        Connect this node to the text you want to save — a <b>Text Loader</b>,
        <b>Text Cleaner</b> or any table with a text column.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon name="save_alt" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Turn a table of text back into a document you can open — plain text, PDF or
          Word. The mirror of <b>Text Loader</b>: what that node takes apart, this one
          puts back together.
        </p>
      </div>

      <q-select
        v-model="format"
        :options="FORMAT_OPTIONS"
        label="Format"
        emit-value
        map-options
        filled
        dense
        class="q-mb-md"
      >
        <template #option="scope">
          <q-item v-bind="scope.itemProps">
            <q-item-section avatar>
              <q-icon :name="scope.opt.icon" />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ scope.opt.label }}</q-item-label>
              <q-item-label caption>{{ scope.opt.description }}</q-item-label>
            </q-item-section>
          </q-item>
        </template>
      </q-select>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-input
            v-model="fileName"
            label="File name"
            :hint="`Saved as ${previewFileName}`"
            filled
            dense
          />
        </div>
        <div class="col-12 col-sm-6">
          <q-select
            v-model="textColumn"
            :options="columnOptions"
            label="Text column"
            hint="Defaults to a column called text."
            emit-value
            map-options
            filled
            dense
            clearable
          />
        </div>
      </div>

      <q-input
        v-model="title"
        label="Document title"
        hint="Optional. Appears as the heading at the top."
        filled
        dense
        clearable
        class="q-mb-md"
      />

      <q-expansion-item
        dense
        icon="tune"
        label="More settings"
        class="q-mb-md editor-node-expansion"
      >
        <div class="q-pa-sm">
          <q-select
            v-model="headingColumn"
            :options="columnOptions"
            label="Heading column"
            hint="A heading is written when this column's value changes, not on every row."
            emit-value
            map-options
            filled
            dense
            clearable
            class="q-mb-sm"
          />
          <!-- Meaningless in plain text, so it is not offered there. -->
          <q-toggle
            v-if="format !== 'txt' && headingColumn"
            v-model="pageBreakBetweenSections"
            label="Start each heading on a new page"
            dense
          />
        </div>
      </q-expansion-item>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="save_alt"
          label="Save document"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div class="text-caption">{{ applyHint }}</div>
      </div>

      <div v-if="documentStats" class="q-mb-md">
        <div class="row items-center q-mb-xs">
          <div class="text-subtitle2">Saved</div>
          <q-space />
          <q-btn
            v-if="fileUrl"
            flat
            dense
            size="sm"
            icon="download"
            label="Download"
            type="a"
            :href="fileUrl"
            target="_blank"
          />
        </div>
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>File</q-item-label>
              <q-item-label>{{ savedFileName }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Size</q-item-label>
              <q-item-label>{{ formatBytes(documentStats.bytes) }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="documentStats.pages">
              <q-item-label caption>Pages</q-item-label>
              <q-item-label>{{ documentStats.pages }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows written</q-item-label>
              <q-item-label>
                {{ documentStats.rows_written }} of {{ documentStats.rows }}
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Paragraphs</q-item-label>
              <q-item-label>{{ documentStats.paragraphs }}</q-item-label>
            </q-item-section>
            <q-item-section v-if="documentStats.sections">
              <q-item-label caption>Sections</q-item-label>
              <q-item-label>{{ documentStats.sections }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <!-- Blank rows are dropped silently otherwise, and "why is my document
             shorter than my table" is a bad thing to have to work out. -->
        <div
          v-if="documentStats.rows_skipped"
          class="text-caption text-warning q-mt-xs"
        >
          {{ documentStats.rows_skipped }}
          {{ documentStats.rows_skipped === 1 ? 'row was' : 'rows were' }}
          empty and left out.
        </div>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="save-document-input"
        title="What will be written"
        :response-data="nodeItem?.response_data"
        :loading="applying"
        show-row-toggle
        v-model:preview-max-rows="resultPreviewMaxRows"
      />
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'SaveDocumentNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors FORMATS in save_document.py. */
const FORMAT_OPTIONS = [
  {
    value: 'txt',
    label: 'Plain text (.txt)',
    icon: 'description',
    description: 'Smallest and most portable. Headings are underlined, which is also '
      + 'valid Markdown.',
  },
  {
    value: 'pdf',
    label: 'PDF (.pdf)',
    icon: 'picture_as_pdf',
    description: 'Paginated and fixed. For sending and printing.',
  },
  {
    value: 'docx',
    label: 'Word (.docx)',
    icon: 'article',
    description: 'Real heading styles, so Word\'s navigation pane and contents work. '
      + 'For handing to someone who will edit it.',
  },
];

/** Mirrors EXTENSIONS in save_document.py. */
const EXTENSIONS = { txt: '.txt', pdf: '.pdf', docx: '.docx' };

const DEFAULT_FORMAT = 'txt';

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const format = ref(DEFAULT_FORMAT);
const fileName = ref('');
const textColumn = ref(null);
const headingColumn = ref(null);
const title = ref('');
const pageBreakBetweenSections = ref(false);

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamData = computed(() => availableColumns.value.length > 0);
const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const columnOptions = computed(() => {
  const textual = nodeItem.value?.response_data?.text_columns_available;
  const source = (textual?.length ? textual : availableColumns.value) || [];
  return source.map((col) => ({ label: col, value: col }));
});

const canApply = computed(() => !applying.value && hasUpstreamData.value);

const documentStats = computed(
  () => nodeItem.value?.response_data?.document_stats || null,
);
const fileUrl = computed(() => nodeItem.value?.response_data?.file_url || null);
const savedFileName = computed(
  () => nodeItem.value?.response_data?.file_name || '',
);

/**
 * What the file will be called. The extension is stripped from what was typed
 * before the chosen one is added, so switching to PDF after typing
 * "contract.docx" does not produce "contract.docx.pdf".
 */
const previewFileName = computed(() => {
  const extension = EXTENSIONS[format.value] || '.txt';
  let stem = (fileName.value || '').trim();
  Object.values(EXTENSIONS).forEach((known) => {
    if (stem.toLowerCase().endsWith(known)) {
      stem = stem.slice(0, -known.length);
    }
  });
  stem = stem.replace(/[^\w.\- ]+/g, '').trim().replace(/^\.+|\.+$/g, '');
  return `${stem || 'document'}${extension}`;
});

const applyHint = computed(() => {
  if (format.value === 'pdf') return 'Paginated, fixed layout.';
  if (format.value === 'docx') return 'Editable, with real heading styles.';
  return 'Plain UTF-8 text.';
});

function formatBytes(value) {
  if (!value && value !== 0) return '—';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.format) format.value = fd.format;
  if (fd.file_name !== undefined) fileName.value = fd.file_name || '';
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.heading_column !== undefined) headingColumn.value = fd.heading_column;
  if (fd.title !== undefined) title.value = fd.title || '';
  if (fd.page_break_between_sections !== undefined) {
    pageBreakBetweenSections.value = !!fd.page_break_between_sections;
  }
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: props.nodeItemId,
    format: format.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (fileName.value.trim()) payload.file_name = fileName.value.trim();
  if (textColumn.value) payload.text_column = textColumn.value;
  if (title.value.trim()) payload.title = title.value.trim();
  // The heading column carries the page-break setting with it: without a
  // heading there are no sections, so a break has nothing to sit between.
  if (headingColumn.value) {
    payload.heading_column = headingColumn.value;
    payload.page_break_between_sections = pageBreakBetweenSections.value;
  }
  return payload;
}

async function handleApply() {
  if (!canApply.value) return;
  applying.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    if (tablePreviewRef.value?.hasPlotlyTable) {
      await tablePreviewRef.value.renderPlot();
    }
    $q.notify({ type: 'positive', message: 'Document saved' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Could not save the document',
      timeout: 8000,
    });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    format.value = DEFAULT_FORMAT;
    fileName.value = '';
    textColumn.value = null;
    headingColumn.value = null;
    title.value = '';
    pageBreakBetweenSections.value = false;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({
  clearConfiguration, buildFormPayload, formatBytes, previewFileName,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';
</style>

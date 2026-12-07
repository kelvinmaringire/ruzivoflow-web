<template>
  <div class="editor-node-panel report-node-container">
    <div class="editor-node-intro">
      <q-icon
        name="description"
        color="primary"
        class="editor-node-intro__icon"
      />
      <p class="text-body2 editor-node-intro__text q-mb-none">
        Turn this workflow into a finished document — cover, executive summary, methodology,
        every chart and result table, findings and conclusion. Run the nodes you want covered
        first, then press <strong>Generate report</strong>.
      </p>
    </div>

    <!-- Document -->
    <div class="report-section q-mb-sm">
      <div class="report-section__label">Document</div>

      <q-btn-toggle
        v-model="formData.format"
        :options="formatOptions"
        toggle-color="primary"
        unelevated
        dense
        spread
        class="report-format-toggle q-mb-sm"
      />

      <q-input
        v-model="formData.title"
        label="Title"
        filled
        dense
        hide-bottom-space
        class="q-mb-sm"
        :placeholder="defaultTitle"
      />
      <q-input
        v-model="formData.subtitle"
        label="Subtitle"
        filled
        dense
        hide-bottom-space
        class="q-mb-sm"
        placeholder="Optional — e.g. the reporting period"
      />
      <div class="row q-col-gutter-sm">
        <div class="col-6">
          <q-input
            v-model="formData.author"
            label="Prepared by"
            filled
            dense
            hide-bottom-space
          />
        </div>
        <div class="col-6">
          <q-input
            v-model="formData.file_name"
            label="File name"
            filled
            dense
            hide-bottom-space
            :hint="fileNameHint"
          />
        </div>
      </div>
    </div>

    <!-- Contents -->
    <div class="report-section q-mb-sm">
      <div class="report-section__label">Contents</div>

      <div class="report-toggle-grid q-mb-sm">
        <q-toggle
          v-for="section in sectionOptions"
          :key="section.key"
          v-model="formData.sections[section.key]"
          :label="section.label"
          dense
          size="sm"
        />
      </div>

      <q-select
        v-model="formData.scope"
        :options="scopeOptions"
        label="What to cover"
        filled
        dense
        hide-bottom-space
        emit-value
        map-options
        class="q-mb-sm"
        :hint="scopeHint"
      />

      <q-select
        v-model="formData.chart_theme"
        :options="chartThemeOptions"
        label="Chart styling"
        filled
        dense
        hide-bottom-space
        emit-value
        map-options
        class="q-mb-sm"
        :hint="chartThemeHint"
      />

      <div class="row q-col-gutter-sm items-start">
        <div class="col-5">
          <q-input
            v-model.number="formData.table_max_rows"
            label="Rows per table"
            type="number"
            filled
            dense
            hide-bottom-space
            :min="1"
            :max="100"
          />
        </div>
        <div class="col-7">
          <q-toggle
            v-model="formData.include_all_tables"
            dense
            size="sm"
            label="Include intermediate tables"
          />
          <div class="report-hint">
            {{ tablesHint }}
          </div>
        </div>
      </div>
    </div>

    <!-- Narrative -->
    <div class="report-section q-mb-sm">
      <div class="report-section__label">Narrative</div>

      <q-toggle
        v-model="formData.use_ai"
        dense
        size="sm"
        label="Let Gemini write the summary, findings and conclusion"
      />
      <div class="report-hint q-mb-sm">
        {{ narrativeHint }}
      </div>

      <q-input
        v-if="formData.use_ai"
        v-model="formData.ai_instructions"
        label="Focus (optional)"
        type="textarea"
        autogrow
        filled
        dense
        hide-bottom-space
        placeholder="e.g. focus on regional performance and call out anything that dropped"
      />
    </div>

    <div class="row items-center q-mb-sm">
      <div
        v-if="!hasUpstreamConnection"
        class="report-warning"
      >
        <q-icon name="link_off" size="16px" />
        Connect a table to set the report’s primary dataset.
      </div>
      <q-space />
      <q-btn
        color="primary"
        icon="auto_stories"
        label="Generate report"
        :disable="generating"
        :loading="generating"
        @click="handleGenerate"
        dense
        unelevated
      />
    </div>

    <q-banner
      v-if="pipelineError"
      dense
      class="bg-negative text-white q-mb-sm"
    >
      {{ pipelineError }}
    </q-banner>

    <q-banner
      v-if="narrativeError"
      dense
      class="report-note-banner q-mb-sm"
    >
      <template #avatar>
        <q-icon name="info" />
      </template>
      The document was generated, but Gemini was unavailable so the written sections came from
      Ruzivoflow instead. ({{ narrativeError }})
    </q-banner>

    <!-- Result -->
    <template v-if="reportSummary">
      <!--
        A miniature of the document's first page. Rendered on white inside the
        dark panel on purpose: it is a preview of a printed sheet, and showing
        it in the editor's own colours would misrepresent what the reader of
        the PDF actually receives.
      -->
      <div class="report-sheet q-mb-sm">
        <div class="report-sheet__letterhead">
          <img
            :src="brandLogo"
            :alt="footerStore.brand"
            class="report-sheet__logo"
          >
          <div class="report-sheet__contact">
            <div
              v-for="line in contactLines"
              :key="line"
            >
              {{ line }}
            </div>
          </div>
        </div>
        <div class="report-sheet__rule" />
        <div class="report-sheet__title">
          {{ reportSummary.title }}
        </div>
        <div
          v-if="reportSummary.subtitle"
          class="report-sheet__subtitle"
        >
          {{ reportSummary.subtitle }}
        </div>
        <div class="report-sheet__meta">
          <div>Workflow: {{ reportSummary.workflow_name || '—' }}</div>
          <div v-if="reportSummary.author">
            Prepared by: {{ reportSummary.author }}
          </div>
          <div v-if="generatedAtLabel">
            Generated: {{ generatedAtLabel }}
          </div>
        </div>
      </div>

      <div class="report-result q-mb-sm">
        <div class="report-result__head">
          <q-icon :name="formatIcon" size="22px" />
          <div class="report-result__title">
            {{ nodeItem?.response_data?.file_name }}{{ formatExtension }}
          </div>
          <q-space />
          <div class="report-result__size">{{ prettySize }}</div>
        </div>
        <div class="report-result__counts">
          <span>{{ reportSummary.node_count }} nodes</span>
          <span>{{ reportSummary.chart_count }} charts</span>
          <span>{{ reportSummary.table_count }} tables</span>
          <span v-if="reportSummary.metric_count">
            {{ reportSummary.metric_count }} metric sets
          </span>
          <span class="report-result__by">{{ narrativeAuthorLabel }}</span>
        </div>
        <q-btn
          color="primary"
          icon="download"
          label="Download report"
          class="q-mt-sm"
          unelevated
          dense
          :loading="downloading"
          :disable="!downloadUrl"
          @click="handleDownload"
        />
      </div>

      <q-expansion-item
        dense
        expand-separator
        icon="subject"
        label="Executive summary"
        class="report-preview"
      >
        <div class="report-preview__body">
          {{ nodeItem?.response_data?.executive_summary }}
        </div>
      </q-expansion-item>

      <q-expansion-item
        v-if="findings.length"
        dense
        expand-separator
        icon="lightbulb"
        label="Key findings"
        class="report-preview"
      >
        <ul class="report-preview__list">
          <li
            v-for="(finding, index) in findings"
            :key="index"
          >
            {{ finding }}
          </li>
        </ul>
      </q-expansion-item>

      <q-expansion-item
        v-if="nodeItem?.response_data?.conclusion"
        dense
        expand-separator
        icon="flag"
        label="Conclusion"
        class="report-preview"
      >
        <div class="report-preview__body">
          {{ nodeItem?.response_data?.conclusion }}
        </div>
      </q-expansion-item>

      <q-expansion-item
        v-if="warnings.length"
        dense
        expand-separator
        icon="warning"
        :label="`Warnings (${warnings.length})`"
        class="report-preview report-preview--warning"
      >
        <ul class="report-preview__list">
          <li
            v-for="(warning, index) in warnings"
            :key="index"
          >
            {{ warning }}
          </li>
        </ul>
      </q-expansion-item>
    </template>

    <div
      v-else-if="!pipelineError"
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon
        name="menu_book"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Generate the report and a download link, summary and findings will appear here.
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { api } from 'src/boot/axios';
import { useEditorStore } from 'src/stores/editor-store';
import { useFooterStore } from 'src/stores/footer-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import brandLogo from 'src/assets/logo/logo.png';

defineOptions({ name: 'ReportNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();
// Fetched once in App.vue and falling back to built-in defaults when the API
// is unreachable, so reading it here never needs its own request or guard.
const footerStore = useFooterStore();

const formatOptions = [
  { label: 'PDF', value: 'pdf', icon: 'picture_as_pdf' },
  { label: 'Word', value: 'docx', icon: 'article' },
];

const scopeOptions = [
  { label: 'The whole workflow', value: 'workflow' },
  { label: 'Only what feeds this node', value: 'upstream' },
];

const chartThemeOptions = [
  { label: 'Styled for the page', value: 'print' },
  { label: 'Exactly as on the canvas', value: 'canvas' },
];

// Order and keys mirror the backend's sections.SECTION_ORDER.
const sectionOptions = [
  { key: 'cover', label: 'Cover' },
  { key: 'executive_summary', label: 'Executive summary' },
  { key: 'introduction', label: 'Introduction' },
  { key: 'data_sources', label: 'Data sources' },
  { key: 'methodology', label: 'Methodology' },
  { key: 'charts', label: 'Charts' },
  { key: 'tables', label: 'Result tables' },
  { key: 'metrics', label: 'Model metrics' },
  { key: 'findings', label: 'Key findings' },
  { key: 'conclusion', label: 'Conclusion' },
  { key: 'appendix', label: 'Appendix' },
];

const EXTENSIONS = { pdf: '.pdf', docx: '.docx' };

const generating = ref(false);
const downloading = ref(false);

function defaultSections() {
  return sectionOptions.reduce((acc, section) => {
    acc[section.key] = true;
    return acc;
  }, {});
}

function defaultFormData() {
  return {
    format: 'pdf',
    title: '',
    subtitle: '',
    author: '',
    file_name: '',
    scope: 'workflow',
    sections: defaultSections(),
    chart_theme: 'print',
    table_max_rows: 15,
    include_all_tables: false,
    use_ai: true,
    ai_instructions: '',
  };
}

const formData = ref(defaultFormData());

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const workflowName = computed(() => (
  editorStore.workflows?.find((w) => w.id === nodeItem.value?.workflow)?.name || ''
));

const defaultTitle = computed(() => (
  workflowName.value ? `${workflowName.value} Report` : 'Workflow Report'
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const hasUpstreamConnection = computed(() => Boolean(incomingConnection.value?.sourceId));

const formatExtension = computed(() => EXTENSIONS[formData.value.format] || '');

const formatIcon = computed(() => (
  formData.value.format === 'docx' ? 'article' : 'picture_as_pdf'
));

const scopeHint = computed(() => (
  formData.value.scope === 'upstream'
    ? 'This node’s ancestry plus the charts branching off it.'
    : 'Every node on the canvas, in execution order.'
));

const chartThemeHint = computed(() => (
  formData.value.chart_theme === 'canvas'
    ? 'Your charts, rendered by Plotly with the editor’s dark styling kept as-is.'
    : 'Your charts, rendered by Plotly — series colours kept, background and axes '
      + 'lightened so they read on paper.'
));

const narrativeHint = computed(() => (
  formData.value.use_ai
    ? 'Gemini interprets the report’s own numbers. If it is unavailable, those '
      + 'sections are still written from the same facts.'
    : 'Those sections are written from the pipeline’s own outputs, with no '
      + 'language model involved.'
));

const tablesHint = computed(() => (
  formData.value.include_all_tables
    ? 'Every step’s table is printed.'
    : 'Only result tables — the ones nothing else consumes.'
));

const fileNameHint = computed(() => {
  const stem = (formData.value.file_name || formData.value.title || '').trim();
  return stem ? `Saved as ${stem}${formatExtension.value}` : `Defaults to the title${formatExtension.value}`;
});

const reportSummary = computed(() => nodeItem.value?.response_data?.report || null);

/**
 * The letterhead, mirroring the one the renderers draw on the document
 * (node_editor/utils/reporting/branding.py). Contact details come from the
 * footer store — the same Wagtail record the backend reads — so the preview
 * and the file cannot show different numbers.
 *
 * The website is a literal here because FooterSettings has no field for it;
 * the backend's own DEFAULTS carry it the same way.
 */
const WEBSITE_LABEL = 'ruzivoflow.com';

const contactLines = computed(() => {
  const { email, phone, address } = footerStore.contact || {};
  return [email, phone, address, WEBSITE_LABEL].filter(Boolean);
});

const generatedAtLabel = computed(() => {
  const raw = reportSummary.value?.generated_at;
  if (!raw) return '';
  const when = new Date(raw);
  if (Number.isNaN(when.getTime())) return '';
  return when.toLocaleString(undefined, {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
});

const narrativeAuthorLabel = computed(() => (
  reportSummary.value?.narrative_by === 'gemini' ? 'Gemini narrative' : 'Ruzivoflow narrative'
));
const findings = computed(() => nodeItem.value?.response_data?.findings || []);
const warnings = computed(() => nodeItem.value?.response_data?.warnings || []);
const narrativeError = computed(() => nodeItem.value?.response_data?.narrative_error || '');

const pipelineError = computed(() => {
  const data = nodeItem.value?.response_data;
  if (!data || data.pipeline_status !== 'error') return '';
  return data.error || data.message || 'The report could not be generated.';
});

const prettySize = computed(() => {
  const bytes = nodeItem.value?.response_data?.size_bytes;
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
});

function resolveApiUrl(url) {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  const base = api.defaults.baseURL.replace(/\/$/, '');
  return `${base}${url.startsWith('/') ? url : `/${url}`}`;
}

const downloadUrl = computed(() => {
  const data = nodeItem.value?.response_data;
  if (!data) return null;
  if (data.file_url) return resolveApiUrl(data.file_url);
  if (data.file_id) return resolveApiUrl(`/api/content_api/documents/${data.file_id}/`);
  return null;
});

function syncFormDataFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  const defaults = defaultFormData();
  formData.value = {
    ...defaults,
    ...fd,
    // Merge over the defaults so a section added to the app after this node
    // was saved is on rather than undefined.
    sections: { ...defaults.sections, ...(fd.sections || {}) },
  };
  delete formData.value.node_item_id;
  delete formData.value.execute_report;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFormDataFromNode(fd),
  { immediate: true },
);

/**
 * execute_report is set ONLY by the Generate button: every other save runs the
 * backend handler too, and re-rendering the document (and re-billing its Gemini
 * call) on each config edit would be slow and expensive. See report.py.
 */
function buildFormPayload({ executeReport = false } = {}) {
  const payload = {
    node_item_id: props.nodeItemId,
    format: formData.value.format,
    title: formData.value.title,
    subtitle: formData.value.subtitle,
    author: formData.value.author,
    file_name: formData.value.file_name,
    scope: formData.value.scope,
    sections: { ...formData.value.sections },
    chart_theme: formData.value.chart_theme,
    table_max_rows: formData.value.table_max_rows || 15,
    include_all_tables: formData.value.include_all_tables,
    use_ai: formData.value.use_ai,
    ai_instructions: formData.value.ai_instructions,
  };
  if (executeReport) {
    payload.execute_report = true;
  }
  return payload;
}

async function handleGenerate() {
  if (generating.value || !nodeItem.value) return;
  generating.value = true;
  try {
    nodeItem.value.formData = buildFormPayload({ executeReport: true });
    await editorStore.editNodeItemFormData(nodeItem.value);
    const data = nodeItem.value?.response_data || {};
    if (data.pipeline_status === 'error') {
      $q.notify({ type: 'negative', message: pipelineError.value });
    } else {
      $q.notify({ type: 'positive', message: data.message || 'Report generated' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to generate the report',
    });
  } finally {
    generating.value = false;
  }
}

async function handleDownload() {
  if (!downloadUrl.value || downloading.value) return;
  downloading.value = true;
  try {
    const { data: blob } = await api.get(downloadUrl.value, { responseType: 'blob' });
    const name = nodeItem.value?.response_data?.file_name || 'report';
    const ext = EXTENSIONS[nodeItem.value?.response_data?.format] || formatExtension.value;
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(blob);
    anchor.download = `${name}${ext}`;
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to download the report',
    });
  } finally {
    downloading.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    formData.value = defaultFormData();
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: generating,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.report-section {
  padding: 10px 12px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: rgba(2, 6, 23, 0.28);
}

.report-section__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--enp-text-muted);
  margin-bottom: 8px;
}

.report-format-toggle {
  border: 1px solid var(--enp-border-soft);
  border-radius: var(--enp-radius-sm);
}

// Two columns so eleven toggles stay scannable instead of becoming a long
// scroll that pushes the Generate button off screen.
.report-toggle-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 10px;
}

.report-hint {
  font-size: 11px;
  color: var(--enp-text-muted);
  margin-top: 2px;
}

.report-warning {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #fcd34d;
}

.report-note-banner {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(125, 211, 252, 0.38);
  color: #bae6fd;
  font-size: 11px;
}

/*
  The document preview. Colours are hard-coded rather than taken from the
  editor's CSS variables because this block is a picture of a printed page:
  it has to stay white and ink-dark whatever theme the canvas is wearing.
  They match node_editor/utils/reporting/theme.py — INK, INK_SOFT, ACCENT and
  BRAND — so the miniature and the file agree.
*/
.report-sheet {
  padding: 12px 14px 14px;
  border-radius: var(--enp-radius-sm);
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 4px 14px rgba(2, 6, 23, 0.45);
}

.report-sheet__letterhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.report-sheet__logo {
  /* The mark is ~4.8:1; height drives the size so the wordmark stays legible
     at panel width without overwhelming the title beneath it. */
  height: 22px;
  width: auto;
  flex-shrink: 0;
}

.report-sheet__contact {
  text-align: right;
  font-size: 9px;
  line-height: 1.45;
  color: #475569;
  overflow-wrap: anywhere;
}

.report-sheet__rule {
  height: 2px;
  background: #ff9800;
  margin: 8px 0 12px;
}

.report-sheet__title {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.25;
  color: #0f172a;
}

.report-sheet__subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: #475569;
}

.report-sheet__meta {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #e2e8f0;
  font-size: 10px;
  line-height: 1.6;
  color: #475569;
}

.report-result {
  padding: 10px 12px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid rgba(56, 189, 248, 0.3);
  background: linear-gradient(
    160deg,
    rgba(56, 189, 248, 0.12) 0%,
    rgba(15, 23, 42, 0.55) 100%
  );
}

.report-result__head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--enp-text);
}

.report-result__title {
  font-weight: 600;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.report-result__size {
  font-size: 11px;
  color: var(--enp-text-muted);
  flex-shrink: 0;
}

.report-result__counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--enp-text-muted);
}

.report-result__by {
  color: #6ee7b7;
}

.report-preview {
  border: 1px solid var(--enp-border-soft);
  border-radius: var(--enp-radius-sm);
  margin-bottom: 6px;
  font-size: 12px;
}

.report-preview--warning {
  border-color: rgba(248, 113, 113, 0.4);
}

.report-preview__body {
  padding: 8px 12px 12px;
  color: var(--enp-text);
  font-size: 12px;
  line-height: 1.5;
}

.report-preview__list {
  margin: 0;
  padding: 4px 12px 12px 28px;
  color: var(--enp-text);
  font-size: 12px;
  line-height: 1.5;
}
</style>

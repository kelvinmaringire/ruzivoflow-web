<template>
  <div class="editor-node-panel text-cleaner-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon name="link_off" size="3em" class="q-mb-md" />
      <div class="text-body1">
        Connect this node to a table that has already run — a <b>Text Loader</b>, or any
        other node with text columns — so its columns and a preview are available here.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon name="cleaning_services" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Tick the operations you want. They always run in the order shown below, whatever
          order you switch them on in — cleaning in the wrong order quietly ruins the text
          (strip the punctuation before the HTML and every <code>&lt;p&gt;</code> tag turns
          into a stray “p”).
        </p>
      </div>

      <!-- Presets: the three combinations people actually reach for. -->
      <div class="row items-center q-gutter-xs q-mb-md">
        <div class="text-caption q-mr-xs">Start from:</div>
        <q-btn
          v-for="preset in PRESETS"
          :key="preset.name"
          outline
          dense
          no-caps
          size="sm"
          color="primary"
          :label="preset.name"
          @click="applyPreset(preset)"
        >
          <q-tooltip class="bg-white text-primary">{{ preset.description }}</q-tooltip>
        </q-btn>
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          label="Clear all"
          @click="clearOperations"
        />
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          panel-key="text-cleaner-input"
          title="Input preview"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
      </div>

      <!-- Operations, rendered in the order the backend applies them. -->
      <q-list bordered separator dark class="q-mb-md">
        <q-item v-for="(op, index) in OPERATIONS" :key="op.name" dense>
          <q-item-section side>
            <div class="text-caption text-grey-6">{{ index + 1 }}</div>
          </q-item-section>
          <q-item-section side top>
            <q-checkbox
              v-model="operations[op.name]"
              dense
              size="sm"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ op.label }}</q-item-label>
            <q-item-label caption>{{ op.description }}</q-item-label>
            <q-item-label v-if="op.example" caption class="text-grey-6">
              <code>{{ op.example }}</code>
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <!-- Only relevant while stopword removal is on. -->
      <q-select
        v-if="operations.remove_stopwords"
        v-model="extraStopwords"
        label="Extra stopwords"
        hint="Added to the built-in English list. Non-English stopwords go here too."
        filled
        dense
        use-input
        use-chips
        multiple
        hide-dropdown-icon
        new-value-mode="add-unique"
        class="q-mb-md"
      />

      <q-select
        v-model="textColumns"
        :options="columnOptions"
        label="Columns to clean"
        hint="Leave empty to clean every text column."
        filled
        dense
        multiple
        use-chips
        emit-value
        map-options
        clearable
        class="q-mb-md"
      />

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="outputMode"
            :options="OUTPUT_MODE_OPTIONS"
            label="Write results to"
            emit-value
            map-options
            filled
            dense
          />
        </div>
        <div v-if="outputMode === 'new_column'" class="col-12 col-sm-6">
          <q-input
            v-model="outputSuffix"
            label="New column suffix"
            filled
            dense
            :error="!outputSuffix"
            error-message="A suffix is needed, or the new column would overwrite the original."
          />
        </div>
      </div>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="send"
          label="Apply cleaning"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div v-if="!enabledCount" class="text-caption text-warning">
          Nothing ticked — the text would pass through unchanged.
        </div>
        <div v-else class="text-caption">
          {{ enabledCount }} operation{{ enabledCount === 1 ? '' : 's' }} will run.
        </div>
      </div>

      <!-- The node's whole value in one pair of lines. The result table below
           shows only cleaned text, so it cannot show what was taken out. -->
      <div v-if="sample" class="text-cleaner-sample q-mb-md">
        <div class="text-subtitle2 q-mb-xs">
          Before and after
          <span class="text-caption text-grey-6">— column “{{ sample.column }}”</span>
        </div>
        <div class="text-caption text-grey-6">Before</div>
        <div class="response-body-container q-mb-sm">
          <pre class="response-body-pretty">{{ sample.before }}</pre>
        </div>
        <div class="text-caption text-grey-6">After</div>
        <div class="response-body-container">
          <pre class="response-body-pretty">{{ sample.after }}</pre>
        </div>
      </div>

      <div v-if="cleanStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Columns cleaned</q-item-label>
              <q-item-label>{{ cleanedColumnsLabel }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Characters removed</q-item-label>
              <q-item-label>{{ charactersRemovedLabel }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="text-cleaner-result"
        title="Cleaned data"
        :response-data="nodeItem?.response_data"
        :loading="applying"
        show-row-toggle
        v-model:preview-max-rows="resultPreviewMaxRows"
      />
    </template>
  </div>
</template>

<script setup>
import {
  ref, reactive, computed, watch,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'TextCleanerNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/**
 * The twelve operations, in the exact order text_cleaner.py's EXECUTION_ORDER
 * applies them. The list is rendered in this order and numbered, because the
 * order is the one thing about this node a user cannot see from the output and
 * cannot change — reordering the array here would misrepresent what runs.
 */
const OPERATIONS = [
  {
    name: 'remove_html',
    label: 'Remove HTML',
    description: 'Strips tags, comments and script/style blocks, then decodes entities.',
    example: '<p>Hi <b>there</b></p> → Hi there',
  },
  {
    name: 'normalize_unicode',
    label: 'Normalize Unicode',
    description: 'Folds full-width characters, ligatures and superscripts to plain forms.',
    example: 'Ｈｅｌｌｏ → Hello',
  },
  {
    name: 'remove_urls',
    label: 'Remove URLs',
    description: 'Drops http, https, ftp and bare www addresses.',
    example: 'Visit https://example.com → Visit',
  },
  {
    name: 'remove_emails',
    label: 'Remove email addresses',
    description: 'Drops anything shaped like an address.',
    example: 'Mail bob@example.com → Mail',
  },
  {
    name: 'remove_emojis',
    label: 'Remove emojis',
    description: 'Drops pictographs, flags and the joiners that build compound emoji.',
    example: 'Great 😍👍 → Great',
  },
  {
    name: 'strip_accents',
    label: 'Strip accents',
    description: 'Reduces accented letters to their base letter.',
    example: 'café naïve → cafe naive',
  },
  {
    name: 'lowercase',
    label: 'Lowercase',
    description: 'Folds everything to lower case.',
    example: 'MiXeD Case → mixed case',
  },
  {
    name: 'remove_punctuation',
    label: 'Remove punctuation',
    description: 'Takes out punctuation. Apostrophes inside a word are closed up rather '
      + 'than spaced, so a contraction does not leave a stray letter behind.',
    example: "Don't stop! → Dont stop",
  },
  {
    name: 'remove_special_characters',
    label: 'Remove special characters',
    description: 'Keeps letters, digits and spaces; everything else goes — currency, '
      + 'maths symbols, arrows. Accented and non-Latin letters are kept.',
    example: 'Cost: $50 + 10% → Cost 50 10',
  },
  {
    name: 'remove_stopwords',
    label: 'Remove stopwords',
    description: 'Drops common English filler words. Matching ignores case, so this works '
      + 'with or without Lowercase.',
    example: 'this is a test → test',
  },
  {
    name: 'collapse_spaces',
    label: 'Remove duplicate spaces',
    description: 'Runs of spaces and tabs become one. Line breaks survive.',
    example: 'too    many → too many',
  },
  {
    name: 'normalize_whitespace',
    label: 'Normalize whitespace',
    description: 'Every run of whitespace, line breaks included, becomes a single space '
      + 'and the ends are trimmed. Flattens the text to one line.',
    example: 'line one\\n\\nline two → line one line two',
  },
];

const OPERATION_NAMES = OPERATIONS.map((op) => op.name);

const PRESETS = [
  {
    name: 'Basic tidy',
    description: 'Fix the markup and the spacing, leave the words alone.',
    operations: ['remove_html', 'normalize_unicode', 'collapse_spaces'],
  },
  {
    name: 'NLP ready',
    description: 'The usual preparation for tokenising, embedding or classifying.',
    operations: [
      'remove_html', 'normalize_unicode', 'remove_urls', 'remove_emails', 'remove_emojis',
      'lowercase', 'remove_punctuation', 'remove_stopwords', 'normalize_whitespace',
    ],
  },
  {
    name: 'Letters only',
    description: 'Everything off except plain lowercase words.',
    operations: [
      'remove_html', 'normalize_unicode', 'remove_urls', 'remove_emails', 'remove_emojis',
      'strip_accents', 'lowercase', 'remove_punctuation', 'remove_special_characters',
      'normalize_whitespace',
    ],
  },
];

const OUTPUT_MODE_OPTIONS = [
  { label: 'Replace the column', value: 'replace' },
  { label: 'Add a new column', value: 'new_column' },
];

const DEFAULT_OUTPUT_SUFFIX = '_clean';

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const previewMaxRows = ref(5);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const operations = reactive(
  Object.fromEntries(OPERATION_NAMES.map((name) => [name, false])),
);
const textColumns = ref([]);
const extraStopwords = ref([]);
const outputMode = ref('replace');
const outputSuffix = ref(DEFAULT_OUTPUT_SUFFIX);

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
const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);
const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

/**
 * The backend reports which columns actually hold text; fall back to every
 * upstream column before the node has run once.
 */
const columnOptions = computed(() => {
  const textual = nodeItem.value?.response_data?.text_columns_available;
  const source = (textual?.length ? textual : availableColumns.value) || [];
  return source.map((col) => ({ label: col, value: col }));
});

const enabledCount = computed(
  () => OPERATION_NAMES.filter((name) => operations[name]).length,
);

const canApply = computed(() => {
  if (applying.value || !hasUpstreamData.value) return false;
  return outputMode.value !== 'new_column' || !!outputSuffix.value;
});

const cleanStats = computed(() => nodeItem.value?.response_data?.clean_stats || null);
const sample = computed(() => nodeItem.value?.response_data?.sample || null);

const cleanedColumnsLabel = computed(() => {
  const columns = cleanStats.value?.columns_cleaned || [];
  return columns.length ? columns.join(', ') : 'none';
});

const charactersRemovedLabel = computed(() => {
  const stats = cleanStats.value;
  if (!stats) return '';
  const removed = Number(stats.characters_removed || 0);
  const before = Number(stats.characters_before || 0);
  const share = before ? Math.round((removed / before) * 100) : 0;
  return `${removed.toLocaleString()} of ${before.toLocaleString()} (${share}%)`;
});

function applyPreset(preset) {
  OPERATION_NAMES.forEach((name) => {
    operations[name] = preset.operations.includes(name);
  });
}

function clearOperations() {
  OPERATION_NAMES.forEach((name) => {
    operations[name] = false;
  });
}

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  const stored = fd.operations;
  if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
    OPERATION_NAMES.forEach((name) => {
      operations[name] = !!stored[name];
    });
  } else if (Array.isArray(stored)) {
    OPERATION_NAMES.forEach((name) => {
      operations[name] = stored.includes(name);
    });
  }
  if (Array.isArray(fd.text_columns)) textColumns.value = [...fd.text_columns];
  if (Array.isArray(fd.extra_stopwords)) extraStopwords.value = [...fd.extra_stopwords];
  if (fd.output_mode) outputMode.value = fd.output_mode;
  if (fd.output_suffix) outputSuffix.value = fd.output_suffix;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: props.nodeItemId,
    operations: { ...operations },
    text_columns: [...(textColumns.value || [])],
    output_mode: outputMode.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  // Only travels with the operation that reads it, so switching stopword
  // removal off does not leave a stale word list in the stored formData for
  // Save Code and the AI Assistant to read as configuration that matters.
  if (operations.remove_stopwords && extraStopwords.value?.length) {
    payload.extra_stopwords = [...extraStopwords.value];
  }
  if (outputMode.value === 'new_column') {
    payload.output_suffix = outputSuffix.value || DEFAULT_OUTPUT_SUFFIX;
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
    $q.notify({ type: 'positive', message: 'Text cleaned successfully' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to clean text',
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
    clearOperations();
    textColumns.value = [];
    extraStopwords.value = [];
    outputMode.value = 'replace';
    outputSuffix.value = DEFAULT_OUTPUT_SUFFIX;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({ clearConfiguration, buildFormPayload, applyPreset });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.text-cleaner-sample .response-body-container {
  max-height: 180px;
}
</style>

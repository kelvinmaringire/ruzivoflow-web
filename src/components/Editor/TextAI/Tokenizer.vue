<template>
  <div class="editor-node-panel tokenizer-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon name="link_off" size="3em" class="q-mb-md" />
      <div class="text-body1">
        Connect this node to a table with text in it — a <b>Text Loader</b> or
        <b>Text Cleaner</b> is the usual source — so its columns and a preview are
        available here.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon name="grid_view" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Break each row's text into tokens. Word and sentence tokens are rules; subword
          tokens are learned from your own text, so they reflect the vocabulary your data
          actually uses.
        </p>
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          panel-key="tokenizer-input"
          title="Input preview"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
      </div>

      <!-- Mode is the node's main decision, so it gets the room. -->
      <q-list bordered separator dark class="q-mb-md">
        <q-item
          v-for="option in MODES"
          :key="option.value"
          clickable
          dense
          @click="mode = option.value"
        >
          <q-item-section side top>
            <q-radio v-model="mode" :val="option.value" dense size="sm" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ option.label }}</q-item-label>
            <q-item-label caption>{{ option.description }}</q-item-label>
            <q-item-label caption class="text-grey-6">
              <code>{{ option.example }}</code>
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <!-- Per-mode options: only the one that applies is shown. -->
      <div v-if="mode === 'word'" class="q-mb-md">
        <q-toggle
          v-model="includePunctuation"
          label="Keep punctuation as its own token"
          dense
          size="sm"
        />
      </div>

      <div v-if="mode === 'character'" class="q-mb-md">
        <q-toggle
          v-model="includeWhitespace"
          label="Keep spaces as tokens"
          dense
          size="sm"
        />
      </div>

      <div v-if="mode === 'subword'" class="q-mb-md">
        <q-input
          v-model.number="numMerges"
          type="number"
          label="Merges to learn"
          filled
          dense
          :min="MIN_NUM_MERGES"
          :max="MAX_NUM_MERGES"
          :error="mergesError !== null"
          :error-message="mergesError"
          hint="More merges means longer pieces. Push it high enough and whole words
            become single tokens, which defeats the point."
        />
        <div class="editor-node-intro q-mt-sm">
          <q-icon name="info_outline" class="editor-node-intro__icon" />
          <p class="text-body2 editor-node-intro__text q-mb-none">
            This learns byte-pair encoding from <b>your</b> text — it is not GPT's or
            BERT's vocabulary. Good for features, vocabulary analysis and out-of-vocabulary
            rates; if the tokens must line up with a specific transformer, use that
            model's own tokenizer.
          </p>
        </div>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="textColumn"
            :options="columnOptions"
            label="Column to tokenize"
            hint="Defaults to a column called text."
            emit-value
            map-options
            filled
            dense
            clearable
          />
        </div>
        <div class="col-12 col-sm-6">
          <q-select
            v-model="outputMode"
            :options="OUTPUT_MODE_OPTIONS"
            label="Output shape"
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
      </div>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="send"
          label="Tokenize"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div class="text-caption">{{ outputShapeHint }}</div>
      </div>

      <!-- One row's text and the tokens it became: the clearest read on
           whether the chosen mode is the one they wanted. -->
      <div v-if="sample" class="q-mb-md">
        <div class="text-subtitle2 q-mb-xs">
          Example
          <span class="text-caption text-grey-6">— column “{{ sample.column }}”</span>
        </div>
        <div class="response-body-container q-mb-sm">
          <pre class="response-body-pretty">{{ sample.text }}</pre>
        </div>
        <div class="row items-center q-gutter-xs q-mb-xs">
          <q-chip
            v-for="(token, index) in sample.tokens"
            :key="`${index}-${token}`"
            dense
            size="sm"
            color="grey-8"
            text-color="white"
            :label="token"
          />
          <span v-if="sample.truncated" class="text-caption text-grey-6">
            … {{ sample.token_count - sample.tokens.length }} more
          </span>
        </div>
        <div class="text-caption text-grey-6">
          {{ sample.token_count }} token{{ sample.token_count === 1 ? '' : 's' }}
        </div>
      </div>

      <div v-if="tokenStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Total tokens</q-item-label>
              <q-item-label>{{ formatNumber(tokenStats.total_tokens) }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Unique</q-item-label>
              <q-item-label>{{ formatNumber(tokenStats.unique_tokens) }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Per row</q-item-label>
              <q-item-label>{{ tokenStats.mean_tokens_per_row }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="topTokens.length">
            <q-item-section>
              <q-item-label caption>Most frequent</q-item-label>
              <q-item-label class="q-mt-xs">
                <q-chip
                  v-for="entry in topTokens"
                  :key="entry.token"
                  dense
                  size="sm"
                  color="primary"
                  text-color="white"
                  :label="`${entry.token} · ${entry.count}`"
                />
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="tokenizer-result"
        title="Tokenized data"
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

defineOptions({ name: 'TokenizerNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors MODES in tokenizer.py. */
const MODES = [
  {
    value: 'word',
    label: 'Word',
    description: 'One token per word. Internal apostrophes are kept, so "don\'t" '
      + 'stays a single token.',
    example: 'I love RuzivoFlow → ["I", "love", "RuzivoFlow"]',
  },
  {
    value: 'sentence',
    label: 'Sentence',
    description: 'One token per sentence. Abbreviations and initials do not end a '
      + 'sentence, so "Dr. Moyo arrived." stays whole.',
    example: 'One. Two! → ["One.", "Two!"]',
  },
  {
    value: 'subword',
    label: 'Subword',
    description: 'Byte-pair encoding learned from your own text. Splits words into '
      + 'reusable pieces, marking continuations with ##.',
    example: 'tokenizing → ["tokeniz", "##ing"]',
  },
  {
    value: 'character',
    label: 'Character',
    description: 'One token per character.',
    example: 'abc → ["a", "b", "c"]',
  },
];

const OUTPUT_MODE_OPTIONS = [
  {
    value: 'column',
    label: 'A tokens column',
    description: 'Keeps one row per input row, adding the token list and a count.',
  },
  {
    value: 'rows',
    label: 'One row per token',
    description: 'The long shape — feed it into Aggregation to count word frequencies.',
  },
];

const MIN_NUM_MERGES = 10;
const MAX_NUM_MERGES = 5000;
const DEFAULT_NUM_MERGES = 300;

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const previewMaxRows = ref(5);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const mode = ref('word');
const textColumn = ref(null);
const outputMode = ref('column');
const numMerges = ref(DEFAULT_NUM_MERGES);
const includePunctuation = ref(false);
const includeWhitespace = ref(false);

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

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

const columnOptions = computed(() => {
  const textual = nodeItem.value?.response_data?.text_columns_available;
  const source = (textual?.length ? textual : availableColumns.value) || [];
  return source.map((col) => ({ label: col, value: col }));
});

/** Same clamp the backend applies, said before Apply rather than after. */
const mergesError = computed(() => {
  const value = Number(numMerges.value);
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < MIN_NUM_MERGES) return `Raised to ${MIN_NUM_MERGES} when it runs.`;
  if (value > MAX_NUM_MERGES) return `Lowered to ${MAX_NUM_MERGES} when it runs.`;
  return null;
});

const canApply = computed(() => !applying.value && hasUpstreamData.value);

const tokenStats = computed(() => nodeItem.value?.response_data?.token_stats || null);
const sample = computed(() => nodeItem.value?.response_data?.sample || null);
const topTokens = computed(() => tokenStats.value?.top_tokens || []);

const outputShapeHint = computed(() => (
  outputMode.value === 'rows'
    ? 'One row per token, other columns carried along.'
    : 'One row per input row, plus a tokens column and a count.'
));

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.mode) mode.value = fd.mode;
  if (fd.output_mode) outputMode.value = fd.output_mode;
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.num_merges != null) numMerges.value = fd.num_merges;
  includePunctuation.value = !!fd.include_punctuation;
  includeWhitespace.value = !!fd.include_whitespace;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: props.nodeItemId,
    mode: mode.value,
    output_mode: outputMode.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (textColumn.value) payload.text_column = textColumn.value;
  // Each per-mode option travels only with the mode that reads it, so an
  // abandoned setting is not left in formData for Save Code and the AI
  // Assistant to read as configuration that matters.
  if (mode.value === 'subword') {
    payload.num_merges = Number(numMerges.value) || DEFAULT_NUM_MERGES;
  }
  if (mode.value === 'word' && includePunctuation.value) {
    payload.include_punctuation = true;
  }
  if (mode.value === 'character' && includeWhitespace.value) {
    payload.include_whitespace = true;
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
    $q.notify({ type: 'positive', message: 'Text tokenized successfully' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to tokenize',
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
    mode.value = 'word';
    textColumn.value = null;
    outputMode.value = 'column';
    numMerges.value = DEFAULT_NUM_MERGES;
    includePunctuation.value = false;
    includeWhitespace.value = false;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({ clearConfiguration, buildFormPayload });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';
</style>

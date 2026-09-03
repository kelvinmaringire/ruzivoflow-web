<template>
  <div class="editor-node-panel sentiment-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon name="link_off" size="3em" class="q-mb-md" />
      <div class="text-body1">
        Connect this node to a table with text in it — a <b>Text Loader</b> or
        <b>Text Cleaner</b> is the usual source — so its columns are available here.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon name="sentiment_satisfied" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Score how positive or negative each row reads. A sentiment lexicon plus
          grammar — spaCy attaches negation and intensifiers to the words they modify,
          so “not great” and “absolutely terrible” land where they should. Runs on this
          server, no API key, no cost.
        </p>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="scale"
            :options="SCALE_OPTIONS"
            label="Scale"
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
        <div class="col-12 col-sm-6">
          <q-select
            v-model="textColumn"
            :options="columnOptions"
            label="Column to score"
            hint="Defaults to a column called text."
            emit-value
            map-options
            filled
            dense
            clearable
          />
        </div>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="neutralBand"
            type="number"
            step="0.05"
            label="Neutral band"
            hint="Below this, a row reads as Neutral."
            filled
            dense
            :error="bandError !== null"
            :error-message="bandError"
          />
        </div>
        <div v-if="scale === 'five'" class="col-12 col-sm-4">
          <q-input
            v-model.number="strongBand"
            type="number"
            step="0.05"
            label="Strong band"
            hint="At or above this, Very Positive / Very Negative."
            filled
            dense
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model="outputColumn"
            label="Output column"
            filled
            dense
            :error="!outputColumn"
            error-message="A column name is needed."
          />
        </div>
      </div>

      <div class="row q-gutter-md q-mb-md">
        <q-toggle v-model="includeScore" label="Add confidence column" dense size="sm" />
        <q-toggle v-model="includePolarity" label="Add polarity column" dense size="sm" />
      </div>

      <!-- The lexicon's one real weakness, and its escape hatch. -->
      <q-expansion-item
        dense
        expand-separator
        icon="tune"
        label="Domain words"
        caption="Teach it your vocabulary"
        class="q-mb-md"
      >
        <div class="q-pa-sm">
          <p class="text-body2 editor-node-intro__text">
            A lexicon does not know your domain. “Sick” is praise in some registers and a
            complaint in others; a product name can read as a word it is not. Add terms
            here with a score from −1 (most negative) to 1 (most positive) — they override
            the built-in list.
          </p>
          <div
            v-for="(entry, index) in lexiconEntries"
            :key="index"
            class="row q-col-gutter-sm q-mb-xs items-start"
          >
            <div class="col-7">
              <q-input v-model="entry.word" label="Word" filled dense />
            </div>
            <div class="col-4">
              <q-input
                v-model.number="entry.score"
                type="number"
                step="0.1"
                label="Score"
                filled
                dense
                :error="!isValidScore(entry.score)"
                error-message="Between -1 and 1."
              />
            </div>
            <div class="col-1">
              <q-btn flat dense round size="sm" icon="delete" @click="removeTerm(index)" />
            </div>
          </div>
          <q-btn
            flat
            dense
            no-caps
            size="sm"
            icon="add"
            label="Add word"
            @click="addTerm"
          />
        </div>
      </q-expansion-item>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="send"
          label="Analyse"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div class="text-caption">{{ scaleHint }}</div>
      </div>

      <!-- One scored row with the words that drove it. Without this, a wrong
           label is a mystery; with it, it is a lexicon entry to fix. -->
      <div v-if="sample" class="q-mb-md">
        <div class="text-subtitle2 q-mb-xs">Example</div>
        <div class="response-body-container q-mb-sm">
          <pre class="response-body-pretty">{{ sample.text }}</pre>
        </div>
        <div class="row items-center q-gutter-xs q-mb-xs">
          <q-badge :color="labelColour(sample.label)" :label="sample.label" />
          <span class="text-caption text-grey-6">
            confidence {{ sample.score }} · polarity {{ sample.polarity }}
          </span>
        </div>
        <div v-if="sample.terms?.length">
          <span class="text-caption text-grey-6">driven by:</span>
          <q-chip
            v-for="(term, index) in sample.terms"
            :key="`${index}-${term.term}`"
            dense
            size="sm"
            :color="term.score >= 0 ? 'positive' : 'negative'"
            text-color="white"
            :label="`${term.negated ? 'not ' : ''}${term.term} ${term.score}`"
          />
        </div>
        <div v-else class="text-caption text-warning">
          No word in this row is in the lexicon — it is Neutral by default, not by
          measurement.
        </div>
      </div>

      <div v-if="sentimentStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Distribution</q-item-label>
              <q-item-label class="q-mt-xs">
                <q-chip
                  v-for="label in sentimentStats.labels"
                  :key="label"
                  dense
                  size="sm"
                  :color="labelColour(label)"
                  text-color="white"
                  :label="`${label} · ${sentimentStats.label_counts[label] ?? 0}`"
                />
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Mean polarity</q-item-label>
              <q-item-label>{{ sentimentStats.mean_polarity }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ sentimentStats.rows }}</q-item-label>
            </q-item-section>
          </q-item>
          <!-- The number that tells you the lexicon does not cover this data. -->
          <q-item v-if="sentimentStats.rows_without_sentiment_words">
            <q-item-section>
              <q-item-label caption>Rows with no sentiment words</q-item-label>
              <q-item-label :class="unmatchedIsHigh ? 'text-warning' : ''">
                {{ sentimentStats.rows_without_sentiment_words }} of
                {{ sentimentStats.rows }}
                <span v-if="unmatchedIsHigh">
                  — the lexicon may not cover this vocabulary. Add domain words above.
                </span>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="topTerms.length">
            <q-item-section>
              <q-item-label caption>Most common sentiment words</q-item-label>
              <q-item-label class="q-mt-xs">
                <q-chip
                  v-for="entry in topTerms"
                  :key="entry.term"
                  dense
                  size="sm"
                  color="grey-8"
                  text-color="white"
                  :label="`${entry.term} · ${entry.count}`"
                />
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="sentiment-result"
        title="Scored data"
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

defineOptions({ name: 'SentimentAnalysisNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors SCALES in sentiment_analysis.py. */
const SCALE_OPTIONS = [
  {
    value: 'three',
    label: 'Three point',
    description: 'Negative · Neutral · Positive. The usual choice.',
  },
  {
    value: 'five',
    label: 'Five point',
    description: 'Adds Very Negative and Very Positive, for text that is emphatic '
      + 'rather than merely negative or positive.',
  },
];

const LABEL_COLOURS = {
  'Very Positive': 'positive',
  Positive: 'positive',
  Neutral: 'grey-7',
  Negative: 'negative',
  'Very Negative': 'negative',
};

const DEFAULT_OUTPUT_COLUMN = 'sentiment';
const DEFAULT_NEUTRAL_BAND = 0.25;
const DEFAULT_STRONG_BAND = 0.72;
/** Above this share of unmatched rows, the lexicon is probably the problem. */
const UNMATCHED_WARNING_SHARE = 0.4;

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const scale = ref('three');
const textColumn = ref(null);
const outputColumn = ref(DEFAULT_OUTPUT_COLUMN);
const neutralBand = ref(DEFAULT_NEUTRAL_BAND);
const strongBand = ref(DEFAULT_STRONG_BAND);
const includeScore = ref(true);
const includePolarity = ref(true);
const lexiconEntries = ref([]);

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

function isValidScore(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= -1 && parsed <= 1;
}

/** Same clamp the backend applies, said before the run rather than after. */
const bandError = computed(() => {
  const value = Number(neutralBand.value);
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < 0 || value > 1) return 'Clamped to 0-1 when it runs.';
  return null;
});

const canApply = computed(() => {
  if (applying.value || !hasUpstreamData.value || !outputColumn.value) return false;
  return lexiconEntries.value.every(
    (entry) => !entry.word.trim() || isValidScore(entry.score),
  );
});

const sentimentStats = computed(
  () => nodeItem.value?.response_data?.sentiment_stats || null,
);
const sample = computed(() => nodeItem.value?.response_data?.sample || null);
const topTerms = computed(() => sentimentStats.value?.top_terms || []);

const unmatchedIsHigh = computed(() => {
  const stats = sentimentStats.value;
  if (!stats?.rows) return false;
  return stats.rows_without_sentiment_words / stats.rows > UNMATCHED_WARNING_SHARE;
});

const scaleHint = computed(() => (
  scale.value === 'five'
    ? 'Five labels: Very Negative through Very Positive.'
    : 'Three labels: Negative, Neutral, Positive.'
));

function labelColour(label) {
  return LABEL_COLOURS[label] || 'grey-7';
}

function addTerm() {
  lexiconEntries.value.push({ word: '', score: 0 });
}

function removeTerm(index) {
  lexiconEntries.value.splice(index, 1);
}

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.scale) scale.value = fd.scale;
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.output_column) outputColumn.value = fd.output_column;
  if (fd.neutral_band != null) neutralBand.value = fd.neutral_band;
  if (fd.strong_band != null) strongBand.value = fd.strong_band;
  if (fd.include_score !== undefined) includeScore.value = !!fd.include_score;
  if (fd.include_polarity !== undefined) includePolarity.value = !!fd.include_polarity;
  if (fd.extra_lexicon && typeof fd.extra_lexicon === 'object') {
    lexiconEntries.value = Object.entries(fd.extra_lexicon)
      .map(([word, score]) => ({ word, score }));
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
    scale: scale.value,
    output_column: outputColumn.value || DEFAULT_OUTPUT_COLUMN,
    neutral_band: Number(neutralBand.value) ?? DEFAULT_NEUTRAL_BAND,
    include_score: includeScore.value,
    include_polarity: includePolarity.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (textColumn.value) payload.text_column = textColumn.value;
  // Only travels with the scale that reads it, so an abandoned strong band is
  // not left in formData for Save Code and the AI Assistant to read as
  // configuration that matters.
  if (scale.value === 'five') {
    payload.strong_band = Number(strongBand.value) ?? DEFAULT_STRONG_BAND;
  }
  const lexicon = {};
  lexiconEntries.value.forEach((entry) => {
    const word = entry.word.trim();
    if (word && isValidScore(entry.score)) lexicon[word] = Number(entry.score);
  });
  if (Object.keys(lexicon).length) payload.extra_lexicon = lexicon;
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
    $q.notify({ type: 'positive', message: 'Sentiment scored successfully' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to score sentiment',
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
    scale.value = 'three';
    textColumn.value = null;
    outputColumn.value = DEFAULT_OUTPUT_COLUMN;
    neutralBand.value = DEFAULT_NEUTRAL_BAND;
    strongBand.value = DEFAULT_STRONG_BAND;
    includeScore.value = true;
    includePolarity.value = true;
    lexiconEntries.value = [];
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({
  clearConfiguration, buildFormPayload, addTerm, removeTerm,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';
</style>

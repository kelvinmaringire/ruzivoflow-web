<template>
  <div class="editor-node-panel text-embedding-node-container">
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
        <q-icon name="scatter_plot" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Turn each row's text into a vector, so rows can be compared by meaning rather
          than by wording. This is what powers semantic search, clustering, duplicate
          detection and retrieval. Everything runs on this server — no API key, no
          per-run cost, no text leaving the machine.
        </p>
      </div>

      <!-- Provider is the consequential choice, so it is a list rather than a
           dropdown: picking the lexical one by accident gives a workflow that
           runs perfectly and answers the wrong question. -->
      <q-list bordered separator dark class="q-mb-md">
        <q-item
          v-for="option in PROVIDERS"
          :key="option.value"
          clickable
          dense
          @click="provider = option.value"
        >
          <q-item-section side top>
            <q-radio v-model="provider" :val="option.value" dense size="sm" />
          </q-item-section>
          <q-item-section>
            <q-item-label>
              {{ option.label }}
              <q-badge
                :color="option.semantic ? 'positive' : 'warning'"
                :label="option.semantic ? 'semantic' : 'lexical'"
                class="q-ml-xs"
              />
            </q-item-label>
            <q-item-label caption>{{ option.description }}</q-item-label>
            <q-item-label caption class="text-grey-6">{{ option.cost }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <div v-if="provider === 'tfidf'" class="editor-node-intro editor-node-intro--error q-mb-md">
        <q-icon name="warning_amber" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          TF-IDF compares <b>words</b>, not meaning. “I like this phone” and “This
          smartphone is great” will score as almost unrelated. Use it when the task really
          is about shared wording — or when the rows are only a few words long, where
          averaging word vectors has too little to work with and this often does better.
        </p>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="textColumn"
            :options="columnOptions"
            label="Column to embed"
            hint="Defaults to a column called text."
            emit-value
            map-options
            filled
            dense
            clearable
          />
        </div>
        <div class="col-12 col-sm-6">
          <q-input
            v-model.number="dimensions"
            type="number"
            label="Dimensions"
            :hint="dimensionsHint"
            filled
            dense
            :min="MIN_DIMENSIONS"
            :max="MAX_DIMENSIONS"
            :error="dimensionsError !== null"
            :error-message="dimensionsError"
          />
        </div>
      </div>

      <div v-if="provider === 'spacy'" class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="spacyModel"
            :options="SPACY_MODEL_OPTIONS"
            label="spaCy pipeline"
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
            v-model="pooling"
            :options="POOLING_OPTIONS"
            label="How the words are combined"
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

      <!-- The model is a server-side install, not something the user can fix
           from here, so the panel says which one it needs before the run
           fails rather than after. -->
      <div v-if="provider === 'spacy'" class="editor-node-intro q-mb-md">
        <q-icon name="info_outline" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          The pipeline has to be installed on the server
          (<code>python -m spacy download {{ spacyModel }}</code>). If it is not, the
          run stops and says so by name — nothing silently falls back to lexical vectors.
        </p>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="outputMode"
            :options="OUTPUT_MODE_OPTIONS"
            label="Store the vector as"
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
          <q-input
            v-model="outputColumn"
            label="Column name"
            filled
            dense
            :error="!outputColumn"
            error-message="A name is needed for the vector column."
          />
        </div>
      </div>

      <q-toggle
        v-model="normalize"
        label="Normalize to unit length (recommended)"
        dense
        size="sm"
        class="q-mb-md"
      />

      <div v-if="tooManyColumns" class="editor-node-intro editor-node-intro--error q-mb-md">
        <q-icon name="error_outline" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          {{ effectiveDimensions }} dimensions is more than the
          {{ MAX_DIMENSION_COLUMNS }}-column limit. Lower the dimensions, or store the
          vector as a single column.
        </p>
      </div>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="bolt"
          label="Embed"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleEmbed"
        />
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          label="Save settings only"
          :disable="applying"
          @click="handleSaveOnly"
        />
        <div class="text-caption">{{ runHint }}</div>
      </div>

      <!-- The pairs are the demonstration: they show, on the user's own data,
           whether the vectors actually capture meaning. -->
      <div v-if="similarPairs.length" class="q-mb-md">
        <div class="text-subtitle2 q-mb-xs">Most similar rows</div>
        <q-list dense bordered separator dark>
          <q-item v-for="(pair, index) in similarPairs" :key="index">
            <q-item-section side>
              <q-badge :color="pair.similarity >= 0.8 ? 'positive' : 'grey-7'">
                {{ pair.similarity.toFixed(3) }}
              </q-badge>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>row {{ pair.row_a }}</q-item-label>
              <q-item-label class="text-body2">{{ pair.text_a }}</q-item-label>
              <q-item-label caption class="q-mt-xs">row {{ pair.row_b }}</q-item-label>
              <q-item-label class="text-body2">{{ pair.text_b }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div v-if="embeddingStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Provider</q-item-label>
              <q-item-label>
                {{ embeddingStats.model }}
                <q-badge
                  :color="embeddingStats.semantic ? 'positive' : 'warning'"
                  :label="embeddingStats.semantic ? 'semantic' : 'lexical'"
                  class="q-ml-xs"
                />
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Dimensions</q-item-label>
              <q-item-label>{{ embeddingStats.dimensions }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Rows embedded</q-item-label>
              <q-item-label>{{ formatNumber(embeddingStats.rows_embedded) }}</q-item-label>
            </q-item-section>
          </q-item>
          <!-- A pipeline with no word vectors still produces vectors, from
               tok2vec — real, but weaker. Saying which kind was used is the
               difference between a disappointing result and a mystery. -->
          <q-item v-if="embeddingStats.vector_source === 'contextual'">
            <q-item-section>
              <q-item-label caption>Vector source</q-item-label>
              <q-item-label>
                This pipeline ships no word vectors, so the contextual tensors were used
                instead. They work, but a pipeline with real vectors
                ({{ SPACY_MODEL_OPTIONS[0].value }}) separates meanings noticeably better.
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="embeddingStats.reduced">
            <q-item-section>
              <q-item-label caption>Reduced</q-item-label>
              <q-item-label>
                {{ embeddingStats.native_dimensions }} native dimensions reduced to
                {{ embeddingStats.dimensions }} with SVD
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="embeddingStats.empty_rows">
            <q-item-section>
              <q-item-label caption>Empty rows</q-item-label>
              <q-item-label>
                {{ embeddingStats.empty_rows }} row(s) had no text and became zero vectors
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="text-embedding-result"
        title="Embedded data"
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

defineOptions({ name: 'TextEmbeddingNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors PROVIDERS in text_embedding.py. */
const PROVIDERS = [
  {
    value: 'spacy',
    label: 'spaCy word vectors',
    semantic: true,
    description: 'Averages meaning-trained word vectors from a pipeline installed on the '
      + 'server, so rows can be close without sharing words. Best on sentences and '
      + 'paragraphs; weak on very short text.',
    cost: 'Free · offline · no API key · needs the model installed.',
  },
  {
    value: 'tfidf',
    label: 'Local TF-IDF',
    semantic: false,
    description: 'Scores which words each row contains, then reduces with SVD. Compares '
      + 'wording, not meaning — but on very short rows that can still be the better bet.',
    cost: 'Free · offline · no model download.',
  },
];

/** Mirrors SPACY_MODELS in text_embedding.py. `native` is the width the model
 *  produces — the ceiling on the dimensions setting, since asking for more
 *  would only pad with zeros. */
const SPACY_MODEL_OPTIONS = [
  {
    value: 'en_core_web_md',
    label: 'en_core_web_md (recommended)',
    native: 300,
    description: '300-dimension word vectors, ~40MB. The default, and the one the '
      + 'server ships with.',
  },
  {
    value: 'en_core_web_lg',
    label: 'en_core_web_lg',
    native: 300,
    description: 'The same 300 dimensions over a much larger vocabulary, ~500MB. Better '
      + 'on rare and specialist words, if an administrator installed it.',
  },
  {
    value: 'en_core_web_sm',
    label: 'en_core_web_sm',
    native: 96,
    description: 'No word vectors at all — falls back to 96-dimension contextual '
      + 'tensors. Small and fast, but the weakest of the three at meaning.',
  },
];

const POOLING_OPTIONS = [
  {
    value: 'content',
    label: 'Content words only',
    description: 'Skips stopwords and punctuation before averaging. Better on short '
      + 'rows, where function words otherwise drown out the meaning.',
  },
  {
    value: 'mean',
    label: 'Every word',
    description: "spaCy's own document vector — a plain average over all tokens.",
  },
];

const OUTPUT_MODE_OPTIONS = [
  {
    value: 'vector',
    label: 'One JSON column',
    description: 'Compact and readable. Downstream Python Code can json.loads it.',
  },
  {
    value: 'columns',
    label: 'One column per dimension',
    description: 'What Clustering and Train need — they want numbers, not a blob.',
  },
];

const MIN_DIMENSIONS = 8;
const MAX_DIMENSIONS = 3072;
const MAX_DIMENSION_COLUMNS = 512;
const DEFAULT_DIMENSIONS = 300;
const DEFAULT_SPACY_MODEL = 'en_core_web_md';
const DEFAULT_POOLING = 'content';
const DEFAULT_OUTPUT_COLUMN = 'embedding';

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const provider = ref('spacy');
const textColumn = ref(null);
const dimensions = ref(DEFAULT_DIMENSIONS);
const spacyModel = ref(DEFAULT_SPACY_MODEL);
const pooling = ref(DEFAULT_POOLING);
const outputMode = ref('vector');
const outputColumn = ref(DEFAULT_OUTPUT_COLUMN);
const normalize = ref(true);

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
const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const columnOptions = computed(() => {
  const textual = nodeItem.value?.response_data?.text_columns_available;
  const source = (textual?.length ? textual : availableColumns.value) || [];
  return source.map((col) => ({ label: col, value: col }));
});

/** The model's own width, which the backend uses as the ceiling. */
const nativeDimensions = computed(() => (
  SPACY_MODEL_OPTIONS.find((m) => m.value === spacyModel.value)?.native ?? null
));

/**
 * What the vector will actually be, as opposed to what was typed. Asking spaCy
 * for more than the model produces gives the model's width, not the request —
 * so the column-count guard below has to reason about this and not `dimensions`.
 */
const effectiveDimensions = computed(() => {
  const typed = Number(dimensions.value) || DEFAULT_DIMENSIONS;
  const asked = Math.max(MIN_DIMENSIONS, Math.min(typed, MAX_DIMENSIONS));
  if (provider.value !== 'spacy' || !nativeDimensions.value) return asked;
  return Math.min(asked, nativeDimensions.value);
});

const dimensionsHint = computed(() => (
  provider.value === 'spacy' && nativeDimensions.value
    ? `${nativeDimensions.value} is this model's own width; less than that reduces with SVD.`
    : 'Number of SVD components.'
));

/** Same clamp the backend applies, said before Embed rather than after. */
const dimensionsError = computed(() => {
  const value = Number(dimensions.value);
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < MIN_DIMENSIONS) return `Raised to ${MIN_DIMENSIONS} when it runs.`;
  if (value > MAX_DIMENSIONS) return `Lowered to ${MAX_DIMENSIONS} when it runs.`;
  return null;
});

const tooManyColumns = computed(() => (
  outputMode.value === 'columns' && effectiveDimensions.value > MAX_DIMENSION_COLUMNS
));

const canApply = computed(() => {
  if (applying.value || !hasUpstreamData.value) return false;
  return !!outputColumn.value && !tooManyColumns.value;
});

const embeddingStats = computed(
  () => nodeItem.value?.response_data?.embedding_stats || null,
);
const similarPairs = computed(() => embeddingStats.value?.similar_pairs || []);

const runHint = computed(() => (
  provider.value === 'spacy'
    ? 'Runs on the server, free. Large tables take a while — nothing runs until you press Embed.'
    : 'Runs locally, free.'
));

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.provider) provider.value = fd.provider;
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.dimensions != null) dimensions.value = fd.dimensions;
  if (fd.spacy_model) spacyModel.value = fd.spacy_model;
  if (fd.pooling) pooling.value = fd.pooling;
  if (fd.output_mode) outputMode.value = fd.output_mode;
  if (fd.output_column) outputColumn.value = fd.output_column;
  if (fd.normalize !== undefined) normalize.value = !!fd.normalize;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

/**
 * `execute` is what tells the backend to spend real server time walking every
 * row through a loaded pipeline. It is never stored as true by the save-only
 * path, so reopening a node and pressing Save cannot silently re-run an
 * embedding over a large table.
 */
function buildFormPayload(execute = false) {
  const payload = {
    node_item_id: props.nodeItemId,
    provider: provider.value,
    dimensions: Number(dimensions.value) || DEFAULT_DIMENSIONS,
    output_mode: outputMode.value,
    output_column: outputColumn.value || DEFAULT_OUTPUT_COLUMN,
    normalize: normalize.value,
    execute_embedding: execute,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (textColumn.value) payload.text_column = textColumn.value;
  // Only meaningful to the spaCy provider, so they do not linger in formData
  // for Save Code and the AI Assistant to read as configuration that matters.
  if (provider.value === 'spacy') {
    payload.spacy_model = spacyModel.value;
    payload.pooling = pooling.value;
  }
  return payload;
}

async function persist(execute) {
  applying.value = true;
  try {
    nodeItem.value.formData = buildFormPayload(execute);
    await editorStore.editNodeItemFormData(nodeItem.value);
    if (execute && tablePreviewRef.value?.hasPlotlyTable) {
      await tablePreviewRef.value.renderPlot();
    }
    $q.notify({
      type: 'positive',
      message: execute ? 'Text embedded successfully' : 'Settings saved',
    });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to embed text',
      timeout: 8000,
    });
  } finally {
    applying.value = false;
  }
}

async function handleEmbed() {
  if (!canApply.value) return;
  await persist(true);
}

async function handleSaveOnly() {
  await persist(false);
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    provider.value = 'spacy';
    textColumn.value = null;
    dimensions.value = DEFAULT_DIMENSIONS;
    spacyModel.value = DEFAULT_SPACY_MODEL;
    pooling.value = DEFAULT_POOLING;
    outputMode.value = 'vector';
    outputColumn.value = DEFAULT_OUTPUT_COLUMN;
    normalize.value = true;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(false),
  isBusy: applying,
});

defineExpose({ clearConfiguration, buildFormPayload });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';
</style>

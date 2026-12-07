<template>
  <div class="editor-node-panel similarity-search-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon name="link_off" size="3em" class="q-mb-md" />
      <div class="text-body1">
        Connect this node to the documents you want to search — a <b>Text Loader</b>,
        <b>Text Cleaner</b> or <b>Text Embedding</b> node.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon name="search" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Find the rows that mean the same thing as your query, even when the wording is
          different. Ask for “reset my password” and “I forgot my login” comes back.
          Runs on this server — no API key, no cost.
        </p>
      </div>

      <!-- The query is the node. Everything else refines it. -->
      <q-input
        v-model="query"
        label="Query"
        placeholder="How can I reset my password?"
        filled
        autogrow
        class="q-mb-md"
        :error="!query.trim()"
        error-message="Enter the text to search for."
        @keyup.enter="handleApply"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="metric"
            :options="METRIC_OPTIONS"
            label="Similarity metric"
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
        <div class="col-12 col-sm-3">
          <q-input
            v-model.number="topK"
            type="number"
            label="Results"
            hint="0 returns everything."
            filled
            dense
            :min="0"
          />
        </div>
        <div class="col-12 col-sm-3">
          <q-input
            v-model.number="minSimilarity"
            type="number"
            step="0.05"
            label="Minimum score"
            hint="Optional cut-off."
            filled
            dense
            clearable
          />
        </div>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="textColumn"
            :options="columnOptions"
            label="Documents column"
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
            v-model="vectorColumn"
            :options="vectorColumnOptions"
            label="Reuse vectors from"
            :hint="vectorHint"
            emit-value
            map-options
            filled
            dense
            clearable
            :disable="!vectorColumnOptions.length"
          />
        </div>
      </div>

      <!-- The one way to get confident nonsense out of this node, so it is
           refused in the panel as well as on the server. -->
      <div
        v-if="incompatibleVectors"
        class="editor-node-intro editor-node-intro--error q-mb-md"
      >
        <q-icon name="error_outline" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Those vectors came from Text Embedding’s
          <b>{{ upstreamProvider }}</b> provider, whose space is fitted on its own corpus
          and not saved — a new query cannot be placed in it, so the scores would be
          meaningless. Switch that node to spaCy, or clear this field and let the search
          embed the text itself.
        </p>
      </div>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="search"
          label="Search"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div class="text-caption">{{ searchHint }}</div>
      </div>

      <!-- The ranked answer, which is what the node is for. -->
      <div v-if="matches.length" class="q-mb-md">
        <div class="row items-center q-mb-xs">
          <div class="text-subtitle2">Top matches</div>
          <q-space />
          <span class="text-caption text-grey-6">{{ resultSummary }}</span>
        </div>
        <q-list dense bordered separator dark>
          <q-item v-for="match in matches" :key="match.rank">
            <q-item-section side>
              <q-badge :color="scoreColour(match.similarity)">
                {{ formatScore(match.similarity) }}
              </q-badge>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>#{{ match.rank }}</q-item-label>
              <q-item-label class="text-body2">{{ match.text }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div v-else-if="searchStats" class="editor-node-placeholder q-mb-md">
        <q-icon name="search_off" size="2em" class="q-mb-sm" />
        <div class="text-body2">
          Nothing scored above the minimum. Lower it, or check that the documents column
          is the right one.
        </div>
      </div>

      <div v-if="searchStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Searched</q-item-label>
              <q-item-label>{{ searchStats.corpus_rows }} rows</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Returned</q-item-label>
              <q-item-label>{{ searchStats.returned_rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Best score</q-item-label>
              <q-item-label>{{ formatScore(searchStats.best_similarity) }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Vectors</q-item-label>
              <q-item-label>
                {{ searchStats.vectors }} · {{ searchStats.dimensions }} dimensions ·
                {{ searchStats.model }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <!-- A pipeline without word vectors still works and retrieves worse.
               A disappointing result with a nameable cause beats a mystery. -->
          <q-item v-if="searchStats.vector_source === 'contextual'">
            <q-item-section>
              <q-item-label caption>Note</q-item-label>
              <q-item-label class="text-warning">
                This pipeline has no word vectors, so matching falls back to context
                tensors — it works, but retrieves noticeably worse. en_core_web_md has
                real vectors.
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="similarity-search-result"
        title="Ranked results"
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

defineOptions({ name: 'SimilaritySearchNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors METRICS in similarity_search.py. */
const METRIC_OPTIONS = [
  {
    value: 'cosine',
    label: 'Cosine',
    description: 'Compares direction and ignores length. The usual choice for text.',
  },
  {
    value: 'euclidean',
    label: 'Euclidean',
    description: 'Straight-line distance, reported as 1/(1+d) so higher still means '
      + 'closer.',
  },
  {
    value: 'dot',
    label: 'Dot product',
    description: 'Rewards long vectors as well as close ones, so it favours wordier rows.',
  },
];

/** Providers whose vectors a fresh query can be compared against. */
const COMPARABLE_PROVIDERS = ['spacy'];

const DEFAULT_TOP_K = 10;
const DEFAULT_OUTPUT_COLUMN = 'similarity';

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const query = ref('');
const metric = ref('cosine');
const textColumn = ref(null);
const vectorColumn = ref(null);
const topK = ref(DEFAULT_TOP_K);
const minSimilarity = ref(null);
const outputColumn = ref(DEFAULT_OUTPUT_COLUMN);
const includeRank = ref(true);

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

const vectorColumnOptions = computed(() => (
  (nodeItem.value?.response_data?.vector_columns_available || [])
    .map((col) => ({ label: col, value: col }))
));

/** Which Text Embedding provider produced the upstream vectors, if any. */
const upstreamProvider = computed(() => (
  sourceNodeItem.value?.response_data?.embedding_stats?.provider
  || nodeItem.value?.response_data?.upstream_embedding_provider
  || null
));

const incompatibleVectors = computed(() => (
  !!vectorColumn.value
  && !!upstreamProvider.value
  && !COMPARABLE_PROVIDERS.includes(upstreamProvider.value)
));

const vectorHint = computed(() => {
  if (!vectorColumnOptions.value.length) {
    return 'No embedding column upstream — the search will embed the text itself.';
  }
  return 'Optional. Reuses an upstream Text Embedding node\'s work.';
});

const canApply = computed(() => (
  !applying.value
  && hasUpstreamData.value
  && !!query.value.trim()
  && !incompatibleVectors.value
));

const searchStats = computed(() => nodeItem.value?.response_data?.search_stats || null);
const matches = computed(() => searchStats.value?.matches || []);

const resultSummary = computed(() => {
  const stats = searchStats.value;
  if (!stats) return '';
  return `${stats.returned_rows} of ${stats.corpus_rows} rows · ${stats.metric}`;
});

const searchHint = computed(() => (
  vectorColumn.value
    ? 'Reusing the upstream vectors.'
    : 'Embeds the documents each time it runs.'
));

function formatScore(value) {
  if (value === null || value === undefined) return '—';
  return Number(value).toFixed(3);
}

/**
 * Only meaningful for the bounded metrics. Dot product is unbounded, so a
 * fixed threshold would colour every result the same and say nothing.
 */
function scoreColour(value) {
  if (metric.value === 'dot') return 'grey-7';
  if (value >= 0.7) return 'positive';
  if (value >= 0.4) return 'warning';
  return 'grey-7';
}

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.query !== undefined) query.value = fd.query || '';
  if (fd.metric) metric.value = fd.metric;
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.vector_column !== undefined) vectorColumn.value = fd.vector_column;
  if (fd.top_k != null) topK.value = fd.top_k;
  if (fd.min_similarity !== undefined) minSimilarity.value = fd.min_similarity;
  if (fd.output_column) outputColumn.value = fd.output_column;
  if (fd.include_rank !== undefined) includeRank.value = !!fd.include_rank;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: props.nodeItemId,
    query: query.value.trim(),
    metric: metric.value,
    top_k: Number.isFinite(Number(topK.value)) ? Number(topK.value) : DEFAULT_TOP_K,
    output_column: outputColumn.value || DEFAULT_OUTPUT_COLUMN,
    include_rank: includeRank.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (textColumn.value) payload.text_column = textColumn.value;
  if (vectorColumn.value) payload.vector_column = vectorColumn.value;
  // An unset cut-off has to stay unset: sending 0 would silently drop every
  // negative cosine score, which is a different search.
  if (minSimilarity.value !== null && minSimilarity.value !== '') {
    payload.min_similarity = Number(minSimilarity.value);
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
    $q.notify({ type: 'positive', message: 'Search complete' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Search failed',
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
    query.value = '';
    metric.value = 'cosine';
    textColumn.value = null;
    vectorColumn.value = null;
    topK.value = DEFAULT_TOP_K;
    minSimilarity.value = null;
    outputColumn.value = DEFAULT_OUTPUT_COLUMN;
    includeRank.value = true;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({
  clearConfiguration, buildFormPayload, formatScore, scoreColour,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';
</style>

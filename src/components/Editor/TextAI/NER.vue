<template>
  <div class="editor-node-panel ner-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon name="link_off" size="3em" class="q-mb-md" />
      <div class="text-body1">
        Connect this node to the text you want to read — a <b>Text Loader</b>,
        <b>Text Cleaner</b> or any table with a text column.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon name="person_search" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Pull the names out of the text — people, organisations, places, dates, money.
          “President Emmerson Mnangagwa visited Harare on Monday” becomes three facts you
          can group and chart. Runs on this server — no API key, no cost.
        </p>
      </div>

      <q-select
        v-model="outputMode"
        :options="OUTPUT_MODE_OPTIONS"
        label="Output shape"
        emit-value
        map-options
        filled
        dense
        class="q-mb-md"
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

      <div class="row q-col-gutter-sm q-mb-md">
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
        <div class="col-12 col-sm-6">
          <q-select
            v-model="spacyModel"
            :options="SPACY_MODELS"
            label="spaCy pipeline"
            hint="md is the balanced default."
            filled
            dense
          />
        </div>
      </div>

      <q-select
        v-model="entityTypes"
        :options="ENTITY_TYPES"
        label="Entity types"
        multiple
        use-chips
        filled
        dense
        class="q-mb-xs"
        :error="!entityTypes.length && !usableCustomEntities.length"
        error-message="Pick at least one type, or add a custom entity below."
      />
      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn flat dense size="sm" label="The usual nine" @click="useDefaultTypes" />
        <q-btn flat dense size="sm" label="Everything" @click="useAllTypes" />
        <q-space />
        <span class="text-caption text-grey-6">
          NUMBER and ORDINAL fire on every figure in the corpus — off by default.
        </span>
      </div>

      <!-- The escape hatch. On local names and local currency the model is
           unreliable, and no setting fixes a model's training data. -->
      <q-expansion-item
        dense
        icon="add_circle_outline"
        :label="`Your own entities (${usableCustomEntities.length})`"
        caption="Phrases the model does not know. These win over what it found."
        class="q-mb-md editor-node-expansion"
      >
        <div class="q-pa-sm">
          <div
            v-for="(entry, index) in customEntities"
            :key="index"
            class="row q-col-gutter-xs q-mb-xs items-center"
          >
            <div class="col">
              <q-input
                v-model="entry.text"
                label="Phrase"
                placeholder="Econet Wireless"
                filled
                dense
              />
            </div>
            <div class="col">
              <q-input
                v-model="entry.type"
                label="Type"
                placeholder="ORGANIZATION"
                filled
                dense
              />
            </div>
            <div class="col-auto">
              <q-btn
                flat
                dense
                round
                icon="close"
                size="sm"
                @click="removeCustomEntity(index)"
              />
            </div>
          </div>
          <q-btn
            flat
            dense
            size="sm"
            icon="add"
            label="Add a phrase"
            @click="addCustomEntity"
          />
          <div class="text-caption text-grey-6 q-mt-sm">
            Matched without regard to case unless you turn that off below. Any type name
            works, including one of your own.
          </div>
        </div>
      </q-expansion-item>

      <q-expansion-item
        dense
        icon="tune"
        label="More settings"
        class="q-mb-md editor-node-expansion"
      >
        <div class="q-pa-sm">
          <q-toggle
            v-model="useSpacyLabels"
            label="Use spaCy's own labels (GPE, ORG, FAC) instead of LOCATION and ORGANIZATION"
            dense
            class="q-mb-sm"
          />
          <q-toggle
            v-model="caseSensitive"
            label="Match my own phrases exactly as typed"
            dense
            class="q-mb-sm"
          />
          <q-toggle
            v-if="outputMode === 'entities'"
            v-model="keepRowsWithoutEntities"
            label="Keep rows with no entities, with the entity columns left blank"
            dense
            class="q-mb-sm"
          />
          <q-input
            v-if="outputMode === 'columns'"
            v-model="columnPrefix"
            label="Column prefix"
            hint="entity_person, entity_location, and so on."
            filled
            dense
          />
          <q-input
            v-if="outputMode === 'annotated'"
            v-model="outputColumn"
            label="Annotated column"
            filled
            dense
          />
        </div>
      </q-expansion-item>

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="person_search"
          label="Find entities"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div class="text-caption">{{ applyHint }}</div>
      </div>

      <div v-if="nerStats" class="q-mb-md">
        <div class="row items-center q-mb-xs">
          <div class="text-subtitle2">What it found</div>
          <q-space />
          <span class="text-caption text-grey-6">{{ resultSummary }}</span>
        </div>
        <div class="row q-gutter-xs q-mb-sm">
          <q-badge
            v-for="(count, type) in nerStats.type_counts"
            :key="type"
            :color="typeColour(type)"
          >
            {{ type }} · {{ count }}
          </q-badge>
        </div>

        <q-list v-if="topEntities.length" dense bordered separator dark>
          <q-item v-for="entry in topEntities" :key="`${entry.entity}-${entry.type}`">
            <q-item-section side>
              <q-badge :color="typeColour(entry.type)">{{ entry.type }}</q-badge>
            </q-item-section>
            <q-item-section>
              <q-item-label class="text-body2">{{ entry.entity }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <span class="text-caption text-grey-6">{{ entry.count }}×</span>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div v-if="samples.length" class="q-mb-md">
        <div class="text-subtitle2 q-mb-xs">Marked up</div>
        <q-list dense bordered separator dark>
          <q-item v-for="(sample, index) in samples" :key="index">
            <q-item-section>
              <q-item-label class="text-body2 ner-sample">{{ sample.text }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <!-- A run that found nothing is almost always the wrong column or the
           wrong kind of text, not a broken model. Say which. -->
      <div
        v-else-if="nerStats && !nerStats.entities_found"
        class="editor-node-placeholder q-mb-md"
      >
        <q-icon name="search_off" size="2em" class="q-mb-sm" />
        <div class="text-body2">
          No entities in {{ nerStats.rows }} rows. Check the text column, and remember
          the model reads English news-style prose — lowercase or heavily abbreviated
          text gives it very little to go on.
        </div>
      </div>

      <div v-if="nerStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows read</q-item-label>
              <q-item-label>{{ nerStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>With entities</q-item-label>
              <q-item-label>{{ nerStats.rows_with_entities }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Unique</q-item-label>
              <q-item-label>{{ nerStats.unique_entities }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="nerStats.custom_matches">
            <q-item-section>
              <q-item-label caption>From your own phrases</q-item-label>
              <q-item-label>{{ nerStats.custom_matches }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Pipeline</q-item-label>
              <q-item-label>{{ nerStats.model }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-else>
            <q-item-section>
              <q-item-label caption>Pipeline</q-item-label>
              <q-item-label>{{ nerStats.model }} · {{ nerStats.labels }} labels</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="ner-result"
        title="Entities"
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

defineOptions({ name: 'NERNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors OUTPUT_MODES in ner.py. */
const OUTPUT_MODE_OPTIONS = [
  {
    value: 'entities',
    label: 'One row per entity',
    description: 'The structured table. Feeds Aggregation — "how often is each '
      + 'organisation mentioned?"',
  },
  {
    value: 'columns',
    label: 'A column per type',
    description: 'Keeps the row count, so it can be filtered, joined or charted '
      + 'against the rest of the row.',
  },
  {
    value: 'annotated',
    label: 'Annotated text',
    description: 'The text with the entities marked in place, [Harare](LOCATION). '
      + 'For reading.',
  },
];

/** Mirrors ENTITY_TYPES in ner.py, in the same order. */
const ENTITY_TYPES = [
  'PERSON', 'ORGANIZATION', 'LOCATION', 'DATE', 'TIME', 'MONEY', 'PERCENT',
  'PRODUCT', 'EVENT', 'GROUP', 'WORK_OF_ART', 'LAW', 'LANGUAGE', 'QUANTITY',
  'ORDINAL', 'NUMBER',
];

/** Mirrors DEFAULT_ENTITY_TYPES in ner.py. */
const DEFAULT_ENTITY_TYPES = [
  'PERSON', 'ORGANIZATION', 'LOCATION', 'DATE', 'TIME', 'MONEY', 'PERCENT',
  'PRODUCT', 'EVENT',
];

const SPACY_MODELS = ['en_core_web_md', 'en_core_web_lg', 'en_core_web_sm'];

const DEFAULT_SPACY_MODEL = 'en_core_web_md';
const DEFAULT_OUTPUT_MODE = 'entities';
const DEFAULT_COLUMN_PREFIX = 'entity_';
const DEFAULT_ANNOTATED_COLUMN = 'annotated_text';

/** One colour per kind of thing, so a tally is readable at a glance. */
const TYPE_COLOURS = {
  PERSON: 'purple',
  ORGANIZATION: 'blue',
  LOCATION: 'teal',
  DATE: 'orange',
  TIME: 'orange',
  MONEY: 'green',
  PERCENT: 'green',
  PRODUCT: 'indigo',
  EVENT: 'pink',
};

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

const outputMode = ref(DEFAULT_OUTPUT_MODE);
const textColumn = ref(null);
const spacyModel = ref(DEFAULT_SPACY_MODEL);
const entityTypes = ref([...DEFAULT_ENTITY_TYPES]);
const customEntities = ref([]);
const useSpacyLabels = ref(false);
const caseSensitive = ref(false);
const keepRowsWithoutEntities = ref(false);
const columnPrefix = ref(DEFAULT_COLUMN_PREFIX);
const outputColumn = ref(DEFAULT_ANNOTATED_COLUMN);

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

/** A phrase with no type cannot be sent, and neither can a type with no phrase. */
const usableCustomEntities = computed(() => customEntities.value.filter(
  (entry) => entry.text?.trim() && entry.type?.trim(),
));

const canApply = computed(() => (
  !applying.value
  && hasUpstreamData.value
  && (entityTypes.value.length > 0 || usableCustomEntities.value.length > 0)
));

const nerStats = computed(() => nodeItem.value?.response_data?.ner_stats || null);
const topEntities = computed(() => nerStats.value?.top_entities || []);
const samples = computed(() => nerStats.value?.samples || []);

const resultSummary = computed(() => {
  const stats = nerStats.value;
  if (!stats) return '';
  return `${stats.entities_found} in ${stats.rows} rows`;
});

const applyHint = computed(() => {
  if (outputMode.value === 'entities') {
    return 'One row per entity — the row count will change.';
  }
  if (outputMode.value === 'columns') {
    return 'Row count stays the same.';
  }
  return 'Adds the marked-up text alongside the original.';
});

function typeColour(type) {
  return TYPE_COLOURS[type] || 'grey-7';
}

function useDefaultTypes() {
  entityTypes.value = [...DEFAULT_ENTITY_TYPES];
}

function useAllTypes() {
  entityTypes.value = [...ENTITY_TYPES];
}

function addCustomEntity() {
  customEntities.value.push({ text: '', type: '' });
}

function removeCustomEntity(index) {
  customEntities.value.splice(index, 1);
}

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.output_mode) outputMode.value = fd.output_mode;
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.spacy_model) spacyModel.value = fd.spacy_model;
  if (Array.isArray(fd.entity_types)) entityTypes.value = [...fd.entity_types];
  if (Array.isArray(fd.extra_entities)) {
    customEntities.value = fd.extra_entities.map((entry) => ({
      text: entry.text || '',
      type: entry.type || '',
    }));
  }
  if (fd.use_spacy_labels !== undefined) useSpacyLabels.value = !!fd.use_spacy_labels;
  if (fd.case_sensitive !== undefined) caseSensitive.value = !!fd.case_sensitive;
  if (fd.keep_rows_without_entities !== undefined) {
    keepRowsWithoutEntities.value = !!fd.keep_rows_without_entities;
  }
  if (fd.column_prefix !== undefined) {
    columnPrefix.value = fd.column_prefix ?? DEFAULT_COLUMN_PREFIX;
  }
  if (fd.output_column) outputColumn.value = fd.output_column;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: props.nodeItemId,
    output_mode: outputMode.value,
    entity_types: [...entityTypes.value],
    spacy_model: spacyModel.value,
    use_spacy_labels: useSpacyLabels.value,
    case_sensitive: caseSensitive.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (textColumn.value) payload.text_column = textColumn.value;
  if (usableCustomEntities.value.length) {
    payload.extra_entities = usableCustomEntities.value.map((entry) => ({
      text: entry.text.trim(),
      type: entry.type.trim().toUpperCase(),
    }));
  }
  // Mode-specific settings are only sent for the mode they belong to, so a
  // saved node does not carry a column prefix that nothing reads.
  if (outputMode.value === 'entities') {
    payload.keep_rows_without_entities = keepRowsWithoutEntities.value;
  }
  if (outputMode.value === 'columns') {
    payload.column_prefix = columnPrefix.value ?? DEFAULT_COLUMN_PREFIX;
  }
  if (outputMode.value === 'annotated') {
    payload.output_column = outputColumn.value || DEFAULT_ANNOTATED_COLUMN;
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
    $q.notify({ type: 'positive', message: 'Entities extracted' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Entity recognition failed',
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
    outputMode.value = DEFAULT_OUTPUT_MODE;
    textColumn.value = null;
    spacyModel.value = DEFAULT_SPACY_MODEL;
    entityTypes.value = [...DEFAULT_ENTITY_TYPES];
    customEntities.value = [];
    useSpacyLabels.value = false;
    caseSensitive.value = false;
    keepRowsWithoutEntities.value = false;
    columnPrefix.value = DEFAULT_COLUMN_PREFIX;
    outputColumn.value = DEFAULT_ANNOTATED_COLUMN;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({
  clearConfiguration,
  buildFormPayload,
  typeColour,
  addCustomEntity,
  removeCustomEntity,
  useDefaultTypes,
  useAllTypes,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.ner-sample {
  white-space: normal;
  word-break: break-word;
}
</style>

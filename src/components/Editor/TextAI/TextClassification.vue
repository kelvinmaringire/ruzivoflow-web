<template>
  <div class="editor-node-panel text-classification-node-container">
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
        <q-icon name="label" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Sort each row into a category you define. Runs entirely on this server — no
          language model, no API key, no cost. The label it writes is the column to hand
          to <b>Train</b> as its target.
        </p>
      </div>

      <!-- Method decides what each label needs from you, so it comes first. -->
      <q-list bordered separator dark class="q-mb-md">
        <q-item
          v-for="option in METHODS"
          :key="option.value"
          clickable
          dense
          @click="method = option.value"
        >
          <q-item-section side top>
            <q-radio v-model="method" :val="option.value" dense size="sm" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ option.label }}</q-item-label>
            <q-item-label caption>{{ option.description }}</q-item-label>
            <q-item-label caption class="text-grey-6">{{ option.tradeoff }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="classificationType"
            :options="TYPE_OPTIONS"
            label="Classification type"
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
            label="Column to classify"
            hint="Defaults to a column called text."
            emit-value
            map-options
            filled
            dense
            clearable
          />
        </div>
      </div>

      <!-- The label editor: the substance of this node's configuration. -->
      <div class="row items-center q-mb-xs">
        <div class="text-subtitle2">Labels</div>
        <q-space />
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          icon="add"
          label="Add label"
          @click="addLabel"
        />
      </div>

      <q-list bordered separator dark class="q-mb-sm">
        <q-item v-for="(label, index) in labels" :key="index">
          <q-item-section>
            <div class="row q-col-gutter-sm items-start">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model="label.name"
                  label="Label name"
                  filled
                  dense
                  :error="!label.name"
                  error-message="A name is needed."
                />
              </div>
              <div class="col-12 col-sm-8">
                <q-select
                  v-if="method === 'keywords'"
                  v-model="label.keywords"
                  label="Keywords and phrases"
                  hint="Multi-word phrases work: “log in”, “where is my order”."
                  filled
                  dense
                  use-input
                  use-chips
                  multiple
                  hide-dropdown-icon
                  new-value-mode="add-unique"
                  :error="!label.keywords.length"
                  error-message="At least one keyword is needed."
                />
                <q-select
                  v-else
                  v-model="label.examples"
                  label="Example texts"
                  :hint="`At least ${MIN_EXAMPLES_PER_LABEL} per label; three or four
                    works much better.`"
                  filled
                  dense
                  use-input
                  use-chips
                  multiple
                  hide-dropdown-icon
                  new-value-mode="add-unique"
                  :error="label.examples.length < MIN_EXAMPLES_PER_LABEL"
                  :error-message="`At least ${MIN_EXAMPLES_PER_LABEL} examples needed.`"
                />
              </div>
            </div>
          </q-item-section>
          <q-item-section side top>
            <q-btn
              flat
              dense
              round
              size="sm"
              icon="delete"
              :disable="labels.length <= 2"
              @click="removeLabel(index)"
            >
              <q-tooltip v-if="labels.length <= 2" class="bg-white text-primary">
                Classification needs at least two labels.
              </q-tooltip>
            </q-btn>
          </q-item-section>
        </q-item>
      </q-list>

      <div v-if="labelError" class="editor-node-intro editor-node-intro--error q-mb-md">
        <q-icon name="error_outline" class="editor-node-intro__icon" />
        <p class="text-body2 editor-node-intro__text q-mb-none">{{ labelError }}</p>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div v-if="classificationType === 'multilabel'" class="col-12 col-sm-4">
          <q-input
            v-model.number="multilabelThreshold"
            type="number"
            step="0.05"
            label="Label threshold"
            hint="A label is assigned at or above this score."
            filled
            dense
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="minConfidence"
            type="number"
            step="0.05"
            label="Minimum confidence"
            hint="Below this, the fallback label is used instead."
            filled
            dense
          />
        </div>
        <div v-if="classificationType !== 'multilabel'" class="col-12 col-sm-4">
          <q-input
            v-model="fallbackLabel"
            label="Fallback label"
            hint="Used when nothing matched."
            filled
            dense
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model="outputColumn"
            label="Output column"
            hint="Hand this to Train as its target."
            filled
            dense
            :error="!outputColumn"
            error-message="A column name is needed."
          />
        </div>
      </div>

      <q-toggle
        v-model="includeConfidence"
        label="Add a confidence column"
        dense
        size="sm"
        class="q-mb-md"
      />

      <div class="row items-center q-gutter-sm q-mb-md">
        <q-btn
          color="positive"
          icon="send"
          label="Classify"
          dense
          unelevated
          :disable="!canApply"
          :loading="applying"
          @click="handleApply"
        />
        <div class="text-caption">{{ methodHint }}</div>
      </div>

      <!-- One classified row, with the keywords that fired: the difference
           between "it said Delivery" and knowing why. -->
      <div v-if="sample" class="q-mb-md">
        <div class="text-subtitle2 q-mb-xs">Example</div>
        <div class="response-body-container q-mb-sm">
          <pre class="response-body-pretty">{{ sample.text }}</pre>
        </div>
        <div class="row items-center q-gutter-xs">
          <q-badge color="primary" :label="sampleLabelText" />
          <span class="text-caption text-grey-6">confidence {{ sample.confidence }}</span>
        </div>
        <div v-if="sample.matched_keywords?.length" class="q-mt-xs">
          <span class="text-caption text-grey-6">matched:</span>
          <q-chip
            v-for="keyword in sample.matched_keywords"
            :key="keyword"
            dense
            size="sm"
            color="grey-8"
            text-color="white"
            :label="keyword"
          />
        </div>
      </div>

      <div v-if="classificationStats" class="stats-container q-mb-md">
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows classified</q-item-label>
              <q-item-label>
                {{ classificationStats.rows - classificationStats.unclassified }}
                of {{ classificationStats.rows }}
              </q-item-label>
            </q-item-section>
            <q-item-section v-if="classificationStats.training_examples">
              <q-item-label caption>Trained on</q-item-label>
              <q-item-label>
                {{ classificationStats.training_examples }} examples
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Per label</q-item-label>
              <q-item-label class="q-mt-xs">
                <q-chip
                  v-for="(count, name) in classificationStats.label_counts"
                  :key="name"
                  dense
                  size="sm"
                  :color="name === classificationStats.fallback_label ? 'warning' : 'primary'"
                  text-color="white"
                  :label="`${name} · ${count}`"
                />
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <PlotlyTablePreview
        v-if="hasResultTable"
        ref="tablePreviewRef"
        panel-key="text-classification-result"
        title="Classified data"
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

defineOptions({ name: 'TextClassificationNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

/** Mirrors METHODS in text_classification.py. */
const METHODS = [
  {
    value: 'keywords',
    label: 'Keywords',
    description: 'You list the words and phrases that signal each label. Matched with '
      + 'spaCy phrase matching, so “log in” matches as a phrase and case does not matter.',
    tradeoff: 'Deterministic and explainable · says “unclassified” when nothing matches.',
  },
  {
    value: 'examples',
    label: 'Examples',
    description: 'You give a few example texts per label and the node fits a classifier '
      + 'on them at run time.',
    tradeoff: 'Generalises past the exact words · always picks something unless you set a '
      + 'minimum confidence.',
  },
];

const TYPE_OPTIONS = [
  {
    value: 'multiclass',
    label: 'Multiclass',
    description: 'One label per row, chosen from many.',
  },
  {
    value: 'binary',
    label: 'Binary',
    description: 'One label per row, from exactly two.',
  },
  {
    value: 'multilabel',
    label: 'Multilabel',
    description: 'Any number of labels per row, each scored on its own.',
  },
];

const MIN_EXAMPLES_PER_LABEL = 2;
const DEFAULT_OUTPUT_COLUMN = 'label';
const DEFAULT_FALLBACK_LABEL = 'unclassified';
const DEFAULT_MULTILABEL_THRESHOLD = 0.5;

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);

function emptyLabel() {
  return { name: '', keywords: [], examples: [] };
}

const method = ref('keywords');
const classificationType = ref('multiclass');
const labels = ref([emptyLabel(), emptyLabel()]);
const textColumn = ref(null);
const outputColumn = ref(DEFAULT_OUTPUT_COLUMN);
const fallbackLabel = ref(DEFAULT_FALLBACK_LABEL);
const multilabelThreshold = ref(DEFAULT_MULTILABEL_THRESHOLD);
const minConfidence = ref(0);
const includeConfidence = ref(true);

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

/**
 * Mirrors resolve_labels in the backend, so the panel refuses a configuration
 * before it becomes a table of "unclassified" rather than after.
 */
const labelError = computed(() => {
  const named = labels.value.filter((label) => label.name.trim());
  if (named.length < 2) return 'Classification needs at least two named labels.';

  const names = named.map((label) => label.name.trim());
  const duplicate = names.find((name, index) => names.indexOf(name) !== index);
  if (duplicate) return `Duplicate label “${duplicate}”.`;

  if (classificationType.value === 'binary' && named.length !== 2) {
    return `Binary classification needs exactly two labels, but ${named.length} are set.`;
  }

  if (method.value === 'keywords') {
    const empty = named.filter((label) => !label.keywords.length);
    if (empty.length) {
      return `These labels have no keywords: ${empty.map((l) => l.name).join(', ')}.`;
    }
  } else {
    const thin = named.filter((label) => label.examples.length < MIN_EXAMPLES_PER_LABEL);
    if (thin.length) {
      return `At least ${MIN_EXAMPLES_PER_LABEL} examples per label. Too few for: `
        + `${thin.map((l) => l.name).join(', ')}.`;
    }
  }
  return null;
});

const canApply = computed(() => (
  !applying.value && hasUpstreamData.value && !labelError.value && !!outputColumn.value
));

const classificationStats = computed(
  () => nodeItem.value?.response_data?.classification_stats || null,
);
const sample = computed(() => nodeItem.value?.response_data?.sample || null);

const sampleLabelText = computed(() => {
  const assigned = sample.value?.label;
  if (Array.isArray(assigned)) return assigned.length ? assigned.join(', ') : 'no labels';
  return String(assigned ?? '');
});

const methodHint = computed(() => (
  method.value === 'keywords'
    ? 'Rows matching nothing get the fallback label.'
    : 'The classifier is fitted fresh on your examples each run.'
));

function addLabel() {
  labels.value.push(emptyLabel());
}

function removeLabel(index) {
  if (labels.value.length <= 2) return;
  labels.value.splice(index, 1);
}

function syncFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  if (fd.method) method.value = fd.method;
  if (fd.classification_type) classificationType.value = fd.classification_type;
  if (Array.isArray(fd.labels) && fd.labels.length) {
    labels.value = fd.labels.map((label) => ({
      name: String(label?.name ?? ''),
      keywords: Array.isArray(label?.keywords) ? [...label.keywords] : [],
      examples: Array.isArray(label?.examples) ? [...label.examples] : [],
    }));
  }
  if (fd.text_column !== undefined) textColumn.value = fd.text_column;
  if (fd.output_column) outputColumn.value = fd.output_column;
  if (fd.fallback_label) fallbackLabel.value = fd.fallback_label;
  if (fd.multilabel_threshold != null) multilabelThreshold.value = fd.multilabel_threshold;
  if (fd.min_confidence != null) minConfidence.value = fd.min_confidence;
  if (fd.include_confidence !== undefined) includeConfidence.value = !!fd.include_confidence;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFromNode(fd),
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: props.nodeItemId,
    method: method.value,
    classification_type: classificationType.value,
    // Only the field this method reads travels with each label, so an
    // abandoned keyword list is not left in formData for Save Code and the AI
    // Assistant to read as configuration that matters.
    labels: labels.value
      .filter((label) => label.name.trim())
      .map((label) => (method.value === 'keywords'
        ? { name: label.name.trim(), keywords: [...label.keywords] }
        : { name: label.name.trim(), examples: [...label.examples] })),
    output_column: outputColumn.value || DEFAULT_OUTPUT_COLUMN,
    min_confidence: Number(minConfidence.value) || 0,
    include_confidence: includeConfidence.value,
    preview_max_rows: resultPreviewMaxRows.value,
  };
  if (textColumn.value) payload.text_column = textColumn.value;
  if (classificationType.value === 'multilabel') {
    payload.multilabel_threshold = Number(multilabelThreshold.value)
      || DEFAULT_MULTILABEL_THRESHOLD;
  } else {
    payload.fallback_label = fallbackLabel.value || DEFAULT_FALLBACK_LABEL;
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
    $q.notify({ type: 'positive', message: 'Text classified successfully' });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to classify text',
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
    method.value = 'keywords';
    classificationType.value = 'multiclass';
    labels.value = [emptyLabel(), emptyLabel()];
    textColumn.value = null;
    outputColumn.value = DEFAULT_OUTPUT_COLUMN;
    fallbackLabel.value = DEFAULT_FALLBACK_LABEL;
    multilabelThreshold.value = DEFAULT_MULTILABEL_THRESHOLD;
    minConfidence.value = 0;
    includeConfidence.value = true;
    resultPreviewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({
  clearConfiguration, buildFormPayload, addLabel, removeLabel,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';
</style>

<template>
  <div class="editor-node-panel preprocess-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node after <strong>Feature Selection</strong> (and usually Split Data on the
        train branch) so target, task type, and selected features are available.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Source table"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="hourglass_empty"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="transform"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Transform schema features for modeling: scaling, encoding, optional
          univariate feature selection, and variance filtering. Handle missing values
          upstream with Cleaning. Fit on training data — target and features come from
          upstream Feature Selection.
        </p>
      </div>

      <div class="column q-gutter-md q-mb-md">
        <template v-if="hasUpstreamMlConfig">
          <q-list
            dense
            bordered
            separator
            dark
            class="rounded-borders q-mb-md"
          >
            <q-item>
              <q-item-section>
                <q-item-label class="text-weight-bold">
                  Upstream ML settings
                </q-item-label>
                <q-item-label caption>
                  From Feature Selection (or an earlier step with ml_config)
                </q-item-label>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section>
                <q-item-label caption>Target</q-item-label>
                <q-item-label>{{ upstreamTarget }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Task</q-item-label>
                <q-item-label>{{ upstreamTaskType }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item v-if="upstreamSelectedFeatures.length">
              <q-item-section>
                <q-item-label caption>Selected features</q-item-label>
                <q-item-label class="text-caption">
                  {{ upstreamSelectedFeatures.join(', ') }}
                </q-item-label>
              </q-item-section>
            </q-item>
            <q-item v-if="upstreamPassthroughColumns.length">
              <q-item-section>
                <q-item-label caption>Passthrough columns</q-item-label>
                <q-item-label class="text-caption">
                  {{ upstreamPassthroughColumns.join(', ') }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </template>

        <div
          v-else
          class="editor-node-intro editor-node-intro--warning q-mb-md"
        >
          <q-icon
            name="warning"
            color="warning"
            class="editor-node-intro__icon"
          />
          <p class="text-body2 editor-node-intro__text q-mb-none">
            Needs upstream <strong>ml_config</strong> with a target column and
            selected features (run Feature Selection first).
          </p>
        </div>

        <q-expansion-item
          dense
          dark
          icon="filter_alt"
          label="Statistical feature selection (optional)"
          header-class="preprocess-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="text-caption text-grey-5">
              Univariate scoring on the encoded feature matrix after imputation and encoding.
              {{ SELECTION_LIMITATION }}
            </div>
            <q-select
              v-model="selectionMethod"
              :options="SELECTION_METHOD_OPTIONS"
              label="Selection method"
              emit-value
              map-options
              dense
              filled
              dark
            />
            <div
              v-if="selectionMethod !== 'none'"
              class="row q-col-gutter-sm"
            >
              <div class="col-12 col-sm-4">
                <q-input
                  v-if="selectionMethod === 'select_k_best'"
                  v-model.number="k"
                  type="number"
                  label="k (top features)"
                  dense
                  filled
                  dark
                  :min="1"
                  hint="Default 10; capped at encoded feature count."
                />
                <q-input
                  v-else
                  v-model.number="percentile"
                  type="number"
                  label="Percentile"
                  dense
                  filled
                  dark
                  :min="0"
                  :max="100"
                  step="1"
                  hint="Keep top percentile by score (default 25)."
                />
              </div>
              <div
                class="col-12"
                :class="scoreFuncUsesRandomState ? 'col-sm-4' : 'col-sm-8'"
              >
                <q-select
                  v-model="scoreFunc"
                  :options="scoreFuncOptions"
                  label="Score function"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  clearable
                  hint="Optional. Empty uses F-test for the upstream task type."
                />
              </div>
              <div
                v-if="scoreFuncUsesRandomState"
                class="col-12 col-sm-4"
              >
                <q-input
                  v-model.number="randomState"
                  type="number"
                  label="Random state"
                  dense
                  filled
                  dark
                  hint="Seed for mutual information (default 42)."
                >
                  <template #prepend>
                    <q-icon name="casino" />
                  </template>
                </q-input>
              </div>
            </div>
          </div>
        </q-expansion-item>

        <q-expansion-item
          dense
          dark
          icon="tune"
          label="Numeric & categorical transforms"
          header-class="preprocess-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="numericScaler"
                  :options="NUMERIC_SCALER_OPTIONS"
                  label="Numeric scaler"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  hint="Applied to all numeric selected features."
                />
              </div>
            </div>

            <div class="row q-col-gutter-sm items-center">
              <div class="col-12 col-sm-4">
                <q-toggle
                  v-model="encodeTarget"
                  label="Encode classification target"
                  color="primary"
                  dark
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-toggle
                  v-model="dropConstant"
                  label="Drop constant features"
                  color="primary"
                  dark
                />
              </div>
              <div
                v-if="dropConstant"
                class="col-12 col-sm-4"
              >
                <q-input
                  v-model.number="varianceThreshold"
                  type="number"
                  label="Variance threshold"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.01"
                  hint="Features below this variance are removed."
                />
              </div>
            </div>
          </div>
        </q-expansion-item>

        <q-expansion-item
          v-if="hasCategoricalFeatureColumns"
          dense
          dark
          icon="category"
          :label="categoricalEncodersExpansionLabel"
          header-class="preprocess-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <p class="text-caption text-grey-5 q-mb-none">
              Non-numeric selected features from upstream column dtypes
              (e.g. string, object, category). Each column gets its own encoder.
            </p>
            <q-select
              v-model="categoricalEncoder"
              :options="CATEGORICAL_ENCODER_OPTIONS"
              label="Default encoder for new columns"
              emit-value
              map-options
              dense
              filled
              dark
            />
            <q-list
              dense
              bordered
              separator
              dark
              class="rounded-borders"
            >
              <q-item
                v-for="col in categoricalFeatureColumns"
                :key="col"
              >
                <q-item-section>
                  <q-item-label>{{ col }}</q-item-label>
                  <q-item-label caption>
                    {{ formatColumnDtype(col) }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-select
                    :model-value="categoricalEncoders[col]"
                    :options="CATEGORICAL_ENCODER_OPTIONS"
                    label="Encoder"
                    emit-value
                    map-options
                    dense
                    filled
                    dark
                    class="categorical-encoder-select"
                    @update:model-value="(value) => setCategoricalEncoder(col, value)"
                  />
                </q-item-section>
              </q-item>
            </q-list>
          </div>
        </q-expansion-item>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply preprocess"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <div
        v-if="isPassThrough"
        class="editor-node-intro editor-node-intro--info q-mb-md"
      >
        <q-icon
          name="info"
          color="grey-5"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Connected — input data is shown below, but preprocessing has not run yet.
          Click <strong>Apply preprocess</strong> to fit on this data.
        </p>
      </div>

      <template v-if="hasRunResult">
        <q-list
          dense
          bordered
          separator
          dark
          class="rounded-borders q-mb-md"
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Preprocess summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge color="positive">
                {{ preprocessConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Target</q-item-label>
              <q-item-label>{{ preprocessConfig.target_column ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Task</q-item-label>
              <q-item-label>{{ preprocessConfig.task_type ?? '—' }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Output features</q-item-label>
              <q-item-label>{{ preprocessConfig.n_output_features ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ preprocessConfig.n_rows ?? outputStats?.rows ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Library</q-item-label>
              <q-item-label>
                {{ preprocessConfig.library ?? 'sklearn' }}
                <span
                  v-if="preprocessConfig.sklearn_version"
                  class="text-caption text-grey-5"
                >
                  v{{ preprocessConfig.sklearn_version }}
                </span>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="preprocessConfig.numeric_columns?.length">
            <q-item-section>
              <q-item-label caption>Numeric columns</q-item-label>
              <q-item-label class="text-caption">
                {{ preprocessConfig.numeric_columns.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="preprocessConfig.categorical_columns?.length">
            <q-item-section>
              <q-item-label caption>Categorical columns</q-item-label>
              <q-item-label class="text-caption">
                {{ preprocessConfig.categorical_columns.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item
            v-if="preprocessConfig.selection_method
              && preprocessConfig.selection_method !== 'none'"
          >
            <q-item-section>
              <q-item-label caption>Selection</q-item-label>
              <q-item-label>
                {{ preprocessConfig.selection_method }}
                <span
                  v-if="preprocessConfig.score_func"
                  class="text-caption text-grey-5"
                >
                  · {{ preprocessConfig.score_func }}
                </span>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item
            v-if="preprocessConfig.numeric_scaler"
          >
            <q-item-section>
              <q-item-label caption>Numeric pipeline</q-item-label>
              <q-item-label>
                {{
                  preprocessConfig.numeric_scaler === 'none'
                    ? 'passthrough'
                    : preprocessConfig.numeric_scaler
                }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item
            v-if="preprocessConfig.categorical_columns?.length"
          >
            <q-item-section>
              <q-item-label caption>Categorical encoders</q-item-label>
              <q-item-label class="text-caption">
                <template
                  v-for="(col, index) in preprocessConfig.categorical_columns"
                  :key="col"
                >
                  <span v-if="index > 0"> · </span>
                  {{ col }}:
                  {{
                    preprocessConfig.categorical_encoders?.[col]
                      ?? preprocessConfig.categorical_encoder
                  }}
                </template>
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <q-table
        v-if="selectionScoreRows.length"
        title="Feature selection scores"
        :rows="selectionScoreRows"
        :columns="SCORE_COLUMNS"
        row-key="feature"
        dense
        flat
        bordered
        dark
        class="feature-scores-table q-mb-md"
        :pagination="{ rowsPerPage: 15 }"
      >
        <template #body-cell-selected="props">
          <q-td :props="props">
            <q-icon
              :name="props.row.selected ? 'check_circle' : 'radio_button_unchecked'"
              :color="props.row.selected ? 'positive' : 'grey-6'"
              size="sm"
            />
          </q-td>
        </template>
        <template #body-cell-score="props">
          <q-td :props="props">
            {{ formatScore(props.row.score) }}
          </q-td>
        </template>
      </q-table>

      <q-table
        v-if="columnMappingRows.length"
        title="Column mapping"
        :rows="columnMappingRows"
        :columns="MAPPING_COLUMNS"
        row-key="source_column"
        dense
        flat
        bordered
        dark
        class="column-mapping-table q-mb-md"
        :pagination="{ rowsPerPage: 10 }"
      >
        <template #body-cell-encoded_columns="props">
          <q-td :props="props">
            <span class="text-caption">{{ props.row.encoded_columns.join(', ') }}</span>
          </q-td>
        </template>
      </q-table>

      <template v-if="outputMlConfig && hasRunResult">
        <q-list
          dense
          bordered
          separator
          dark
          class="rounded-borders q-mb-md"
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Model-ready features
              </q-item-label>
              <q-item-label caption>
                ml_config pass-through with encoded output column names
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Target</q-item-label>
              <q-item-label>{{ outputMlConfig.target_column ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Task</q-item-label>
              <q-item-label>{{ outputMlConfig.task_type ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Output features</q-item-label>
              <q-item-label>
                {{ outputMlConfig.selected_features?.length ?? 0 }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputMlConfig.selected_features?.length">
            <q-item-section>
              <q-item-label caption>Encoded feature names</q-item-label>
              <q-item-label class="text-caption">
                {{ outputMlConfig.selected_features.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <PlotlyTablePreview
        v-if="hasResultTable"
        title="Preprocessed output"
        :response-data="outputResponseData"
        show-row-toggle
        v-model:preview-max-rows="previewMaxRows"
        :toggle-disabled="running"
        :loading="running"
      />

      <div
        v-if="outputStats"
        class="stats-container q-mt-sm"
      >
        <q-list
          dense
          bordered
          separator
          dark
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Output artifacts
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats">
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ outputStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ outputStats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats?.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column names</q-item-label>
              <q-item-label class="text-caption">
                {{ outputStats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div
        v-if="hasRunResult && !hasResultTable && !running"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="table_view"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Preprocessing finished and the output data was saved, but no interactive table
          preview appears above once this step runs. Check the stats or connect the next node
          in your workflow.
        </div>
      </div>

      <div
        v-if="!hasRunResult && !running"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="model_training"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure preprocessing options and run to produce model-ready encoded features.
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
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { normalizeBool } from 'src/utils/editorNodeUtils';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable.js';
import {
  buildDtypeColumnMap,
  pandasDtypeToUiType,
} from '../DataManipulation/utils/schemaEditorPipeline.js';

defineOptions({ name: 'PreprocessNodePanel' });

const CATEGORICAL_ENCODER_VALUES = new Set(['none', 'onehot', 'ordinal', 'label']);

const NUMERIC_SCALER_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Standard', value: 'standard' },
  { label: 'Robust', value: 'robust' },
  { label: 'MinMax', value: 'minmax' },
];

const CATEGORICAL_ENCODER_OPTIONS = [
  { label: 'None (drop from model)', value: 'none' },
  { label: 'One-hot', value: 'onehot' },
  { label: 'Ordinal', value: 'ordinal' },
  { label: 'Label', value: 'label' },
];

const SELECTION_METHOD_OPTIONS = [
  { label: 'None (keep all encoded features)', value: 'none' },
  {
    label: 'Select K best (top K encoded features by score)',
    value: 'select_k_best',
  },
  {
    label: 'Select percentile (keep features above score cutoff)',
    value: 'select_percentile',
  },
];

const MUTUAL_INFO_SCORES = new Set(['mutual_info_classif', 'mutual_info_regression']);
const DEFAULT_RANDOM_STATE = 42;
const SELECTION_LIMITATION = (
  'Scores each encoded feature independently; does not capture interactions or multicollinearity.'
);

const CLASSIFICATION_SCORES = [
  {
    label: 'F-test — linear link to category labels (classification)',
    value: 'f_classif',
  },
  {
    label: 'Mutual information — any link to labels, including nonlinear (classification)',
    value: 'mutual_info_classif',
  },
];

const REGRESSION_SCORES = [
  {
    label: 'F-test — linear link to numeric target (regression)',
    value: 'f_regression',
  },
  {
    label: 'Mutual information — any link to target, including nonlinear (regression)',
    value: 'mutual_info_regression',
  },
];

const SCORE_COLUMNS = [
  {
    name: 'rank', label: 'Rank', field: 'rank', align: 'right', sortable: true,
  },
  {
    name: 'feature', label: 'Feature', field: 'feature', align: 'left', sortable: true,
  },
  {
    name: 'score', label: 'Score', field: 'score', align: 'right', sortable: true,
  },
  {
    name: 'selected', label: 'Selected', field: 'selected', align: 'center',
  },
];

const MAPPING_COLUMNS = [
  {
    name: 'source_column',
    label: 'Source',
    field: 'source_column',
    align: 'left',
    sortable: true,
  },
  {
    name: 'transform',
    label: 'Transform',
    field: 'transform',
    align: 'left',
    sortable: true,
  },
  {
    name: 'encoded_columns',
    label: 'Output columns',
    field: 'encoded_columns',
    align: 'left',
  },
];

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const numericScaler = ref('none');
const categoricalEncoder = ref('none');
const categoricalEncoders = ref({});
const encodeTarget = ref(true);
const dropConstant = ref(false);
const varianceThreshold = ref(0);
const selectionMethod = ref('none');
const k = ref(10);
const percentile = ref(25);
const scoreFunc = ref(null);
const randomState = ref(DEFAULT_RANDOM_STATE);
const running = ref(false);

function normalizeResponseData(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

function pickMlConfig(responseData) {
  const rd = normalizeResponseData(responseData);
  const ml = rd?.ml_config;
  if (!ml || typeof ml !== 'object') return null;
  const target = ml.target_column;
  return target ? ml : null;
}

function findUpstreamMlConfig(startNode, workflowId) {
  let current = startNode;
  const visited = new Set();
  const { connections, node_items: nodeItems } = editorStore;

  while (current && !visited.has(current.html_id)) {
    const currentHtmlId = current.html_id;
    visited.add(currentHtmlId);
    const ml = pickMlConfig(current.response_data);
    if (ml) return ml;

    const sourceId = connections.find(
      (c) => c.workflow === workflowId && c.targetId === currentHtmlId,
    )?.sourceId;
    if (!sourceId) break;
    current = nodeItems.find((n) => n.html_id === sourceId) ?? null;
  }

  return {};
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const sourceNodeItem = computed(() => {
  const node = nodeItem.value;
  if (!node) return null;
  const connection = editorStore.connections.find(
    (c) => c.workflow === node.workflow && c.targetId === node.html_id,
  );
  if (!connection?.sourceId) return null;
  return editorStore.node_items.find((n) => n.html_id === connection.sourceId);
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const upstreamDtypeMap = computed(
  () => buildDtypeColumnMap(sourceNodeItem.value?.response_data?.stats),
);

const upstreamMlConfig = computed(() => {
  const start = sourceNodeItem.value;
  const workflowId = nodeItem.value?.workflow;
  if (!start || !workflowId) return {};
  return findUpstreamMlConfig(start, workflowId);
});

const upstreamTarget = computed(
  () => upstreamMlConfig.value.target_column ?? null,
);

const upstreamTaskType = computed(
  () => upstreamMlConfig.value.task_type ?? null,
);

const upstreamSelectedFeatures = computed(() => {
  const features = upstreamMlConfig.value.selected_features;
  return Array.isArray(features) ? features.map(String) : [];
});

const upstreamPassthroughColumns = computed(() => {
  const cols = upstreamMlConfig.value.passthrough_columns;
  return Array.isArray(cols) ? cols.map(String).filter(Boolean) : [];
});

const hasUpstreamMlConfig = computed(
  () => Boolean(upstreamTarget.value && upstreamTaskType.value),
);

const hasUpstreamData = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  if (!rd) return false;
  if (rd.parquet_file_id != null) return true;
  return availableColumns.value.length > 0;
});

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const outputResponseData = computed(
  () => normalizeResponseData(nodeItem.value?.response_data),
);

const hasResultTable = computed(
  () => hasTablePreviewData(outputResponseData.value),
);

const outputStats = computed(() => outputResponseData.value?.stats ?? null);

const preprocessConfig = computed(
  () => outputResponseData.value?.preprocess_config ?? null,
);

const activeSchemaFeatures = computed(() => {
  const target = upstreamTarget.value;
  return upstreamSelectedFeatures.value.filter((col) => col && col !== target);
});

function isNumericDtype(dtypeStr) {
  if (dtypeStr == null || dtypeStr === '') return null;
  const ui = pandasDtypeToUiType(dtypeStr);
  return ui === 'int' || ui === 'float';
}

const categoricalFeatureColumns = computed(() => {
  const dtypeMap = upstreamDtypeMap.value;
  const fromRun = preprocessConfig.value?.categorical_columns;
  if ((!dtypeMap || !Object.keys(dtypeMap).length) && Array.isArray(fromRun)) {
    return fromRun.filter((col) => activeSchemaFeatures.value.includes(col));
  }
  return activeSchemaFeatures.value.filter((col) => {
    const dtype = dtypeMap?.[col];
    if (dtype == null) return false;
    return !isNumericDtype(dtype);
  });
});

const hasCategoricalFeatureColumns = computed(
  () => categoricalFeatureColumns.value.length > 0,
);

const categoricalEncodersExpansionLabel = computed(() => {
  const count = categoricalFeatureColumns.value.length;
  return count ? `Categorical encoders (${count})` : 'Categorical encoders';
});

function formatColumnDtype(col) {
  const dtype = upstreamDtypeMap.value?.[col];
  if (dtype == null || dtype === '') return 'dtype object — run upstream step';
  const ui = pandasDtypeToUiType(dtype);
  return `${dtype} (${ui})`;
}

function syncCategoricalEncoderMap(cols) {
  const defaultEnc = categoricalEncoder.value;
  const next = { ...categoricalEncoders.value };
  cols.forEach((col) => {
    if (!next[col] || !CATEGORICAL_ENCODER_VALUES.has(next[col])) {
      next[col] = defaultEnc;
    }
  });
  Object.keys(next).forEach((col) => {
    if (!cols.includes(col)) delete next[col];
  });
  categoricalEncoders.value = next;
}

const columnMappingRows = computed(
  () => outputResponseData.value?.column_mapping ?? [],
);

const selectionScoreRows = computed(
  () => preprocessConfig.value?.feature_selection?.scores ?? [],
);

const scoreFuncOptions = computed(() => {
  const task = upstreamTaskType.value;
  if (task === 'classification') return CLASSIFICATION_SCORES;
  if (task === 'regression') return REGRESSION_SCORES;
  return [...CLASSIFICATION_SCORES, ...REGRESSION_SCORES];
});

const scoreFuncUsesRandomState = computed(
  () => scoreFunc.value != null && MUTUAL_INFO_SCORES.has(scoreFunc.value),
);

const outputMlConfig = computed(
  () => outputResponseData.value?.ml_config ?? null,
);

const hasRunResult = computed(
  () => preprocessConfig.value?.status === 'complete',
);

const isPassThrough = computed(
  () => preprocessConfig.value?.status === 'not_executed',
);

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const canRun = computed(() => {
  if (!hasUpstreamData.value) return false;
  const hasFeatures = upstreamSelectedFeatures.value.length > 0;
  return Boolean(upstreamTarget.value && upstreamTaskType.value && hasFeatures);
});

function formatScore(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
      return value.toExponential(3);
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
}

function pickAllowed(raw, allowed, fallback) {
  const value = String(raw ?? fallback).trim().toLowerCase();
  return allowed.has(value) ? value : fallback;
}

function setCategoricalEncoder(col, value) {
  categoricalEncoders.value = {
    ...categoricalEncoders.value,
    [col]: pickAllowed(value, CATEGORICAL_ENCODER_VALUES, categoricalEncoder.value),
  };
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  payload.numeric_scaler = numericScaler.value;
  payload.categorical_encoder = categoricalEncoder.value;
  if (Object.keys(categoricalEncoders.value).length) {
    payload.categorical_encoders = { ...categoricalEncoders.value };
  }
  payload.encode_target = encodeTarget.value;
  payload.drop_constant = dropConstant.value;
  payload.variance_threshold = varianceThreshold.value;
  payload.selection_method = selectionMethod.value;
  if (selectionMethod.value === 'select_k_best') {
    payload.k = k.value;
  } else if (selectionMethod.value === 'select_percentile') {
    payload.percentile = percentile.value;
  }
  if (scoreFunc.value) {
    payload.score_func = scoreFunc.value;
    if (MUTUAL_INFO_SCORES.has(scoreFunc.value)) {
      payload.random_state = randomState.value;
    }
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  numericScaler.value = pickAllowed(
    fd.numeric_scaler ?? fd.numericScaler,
    new Set(['none', 'standard', 'robust', 'minmax']),
    'none',
  );
  categoricalEncoder.value = pickAllowed(
    fd.categorical_encoder ?? fd.categoricalEncoder,
    CATEGORICAL_ENCODER_VALUES,
    'none',
  );

  const rawEncoders = fd.categorical_encoders ?? fd.categoricalEncoders;
  if (rawEncoders && typeof rawEncoders === 'object') {
    const next = {};
    Object.entries(rawEncoders).forEach(([col, enc]) => {
      next[col] = pickAllowed(enc, CATEGORICAL_ENCODER_VALUES, categoricalEncoder.value);
    });
    categoricalEncoders.value = next;
  }

  encodeTarget.value = normalizeBool(
    fd.encode_target ?? fd.encodeTarget,
    true,
  );
  dropConstant.value = normalizeBool(
    fd.drop_constant ?? fd.dropConstant,
    true,
  );

  if (fd.variance_threshold != null || fd.varianceThreshold != null) {
    const n = Number(fd.variance_threshold ?? fd.varianceThreshold);
    varianceThreshold.value = Number.isNaN(n) ? 0 : n;
  }

  const selMethod = fd.selection_method ?? fd.selectionMethod ?? fd.method;
  selectionMethod.value = pickAllowed(
    selMethod,
    new Set(['none', 'select_k_best', 'select_percentile']),
    'none',
  );
  if (fd.k != null) k.value = Number(fd.k) || 10;
  if (fd.percentile != null) percentile.value = Number(fd.percentile) || 25;
  const sf = pickFormString(fd, 'score_func', 'scoreFunc');
  scoreFunc.value = sf || null;
  if (fd.random_state != null || fd.randomState != null) {
    const n = Number(fd.random_state ?? fd.randomState);
    randomState.value = Number.isFinite(n) ? n : DEFAULT_RANDOM_STATE;
  }
}

watch(
  () => ({
    fd: nodeItem.value?.formData,
    cols: availableColumns.value,
  }),
  ({ fd, cols }) => {
    if (!cols.length) return;
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(categoricalFeatureColumns, (cols) => {
  syncCategoricalEncoderMap(cols);
}, { immediate: true });

watch(upstreamTaskType, () => {
  if (!scoreFunc.value) return;
  const allowed = new Set(scoreFuncOptions.value.map((o) => o.value));
  if (!allowed.has(scoreFunc.value)) scoreFunc.value = null;
});

async function handleRun() {
  if (selectionMethod.value === 'select_k_best' && (!k.value || k.value < 1)) {
    $q.notify({ type: 'warning', message: 'k must be at least 1' });
    return;
  }

  if (dropConstant.value) {
    const threshold = Number(varianceThreshold.value);
    if (Number.isNaN(threshold) || threshold < 0) {
      $q.notify({ type: 'warning', message: 'Variance threshold must be a non-negative number' });
      return;
    }
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({
      type: 'positive',
      message: 'Preprocessing completed',
    });
  } catch {
    $q.notify({
      type: 'negative',
      message: 'Preprocessing failed',
    });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  numericScaler.value = 'none';
  categoricalEncoder.value = 'none';
  categoricalEncoders.value = {};
  encodeTarget.value = true;
  dropConstant.value = false;
  varianceThreshold.value = 0;
  selectionMethod.value = 'none';
  k.value = 10;
  percentile.value = 25;
  scoreFunc.value = null;
  randomState.value = DEFAULT_RANDOM_STATE;
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState,
  buildFormPayload: () => buildFormData(),
  isBusy: running,
});

defineExpose({
  clearConfiguration,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.preprocess-expansion-header {
  color: #e2e8f0;
}

.categorical-encoder-select {
  min-width: 9rem;
}

.column-mapping-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

.feature-scores-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}

</style>

<template>
  <div class="editor-node-panel cleaning-node-container">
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
        Connect this node to a node that has produced a table preview (Read CSV / Excel / JSON,
        Select Columns, Filter, or similar) so column names and preview are available.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="table_chart"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Upstream data</span>
        </div>
        <div
          v-if="hasUpstreamTable"
          class="table-container"
        >
          <div v-html="sanitizedUpstreamTable" />
        </div>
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
            Run the upstream node to load its table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="cleaning-pipeline-intro text-body2 q-mb-md text-grey-5">
        All steps start off. Enable only what you need; the backend runs them in order from top to
        bottom.
      </div>

      <div class="cleaning-pipeline-scroll">
        <div class="column q-gutter-lg q-pb-xl">
          <q-card
            v-for="(entry, idx) in pipeline"
            :key="entry.step"
            flat
            bordered
            class="cleaning-step-card"
          >
            <q-card-section class="cleaning-step-card__section">
              <div class="cleaning-step-card__header row items-start q-mb-md">
                <div class="text-subtitle1 text-weight-medium cleaning-step-card__title col">
                  {{ idx + 1 }}. {{ stepLabels[entry.step] }}
                </div>
                <div class="row items-center q-gutter-xs q-ml-sm flex-shrink-0">
                  <q-toggle
                    v-model="entry.enabled"
                    color="primary"
                    size="lg"
                    aria-label="Include this step when the workflow runs"
                  />
                  <q-icon
                    name="help_outline"
                    size="sm"
                    class="text-grey-5"
                    aria-hidden="true"
                  >
                    <q-tooltip
                      anchor="center left"
                      self="center right"
                      class="bg-grey-9 text-body2"
                      :offset="[8, 0]"
                    >
                      When on, this step is included when the workflow runs on the server.
                    </q-tooltip>
                  </q-icon>
                </div>
              </div>

              <div class="cleaning-step-card__controls column q-gutter-md">
              <!-- Duplicates -->
              <template v-if="entry.step === 'duplicates'">
                <q-select
                  v-model="entry.config.mode"
                  :options="duplicateModeOptions"
                  label="Mode"
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
                <q-select
                  v-if="entry.config.mode === 'subset'"
                  v-model="entry.config.subset_columns"
                  :options="columnOptions"
                  label="Columns for uniqueness"
                  hint="Keep first row for each unique combination of these columns"
                  multiple
                  use-chips
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
              </template>

              <!-- Missing values -->
              <template v-else-if="entry.step === 'missing_values'">
                <q-select
                  v-model="entry.config.strategy"
                  :options="missingStrategyOptions"
                  label="Strategy"
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
                <q-input
                  v-if="entry.config.strategy === 'drop_columns'"
                  v-model.number="entry.config.drop_columns_max_null_fraction"
                  type="number"
                  label="Max null fraction per column"
                  hint="0 to 1. Example 0.5: drop columns that are mostly null."
                  outlined
                  stack-label
                  dark
                  :min="0"
                  :max="1"
                  step="0.05"
                  class="cleaning-field"
                />
                <q-input
                  v-if="entry.config.strategy === 'fill_constant'"
                  v-model="entry.config.fill_constant_value"
                  label="Constant fill value"
                  hint="Number or text, e.g. 0 or Unknown"
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
              </template>

              <!-- Text clean -->
              <template v-else-if="entry.step === 'text_clean'">
                <div class="column q-gutter-md">
                  <q-checkbox
                    v-model="entry.config.trim_whitespace"
                    label="Trim leading and trailing whitespace"
                    dark
                    class="cleaning-check"
                  />
                  <div class="col-12 col-sm-8">
                    <q-select
                      v-model="entry.config.case_normalization"
                      :options="caseOptions"
                      label="Letter case"
                      emit-value
                      map-options
                      outlined
                      stack-label
                      dark
                      class="cleaning-field"
                    />
                  </div>
                  <q-checkbox
                    v-model="entry.config.remove_special_characters"
                    label="Strip non-alphanumeric characters (spaces stay)"
                    dark
                    class="cleaning-check"
                  />
                  <q-checkbox
                    v-model="entry.config.standardize_spacing"
                    label="Collapse repeated spaces into one"
                    dark
                    class="cleaning-check"
                  />
                  <q-select
                    v-model="entry.config.columns"
                    :options="columnOptions"
                    label="Only these columns (optional)"
                    hint="Leave empty so the backend picks string / object columns."
                    multiple
                    use-chips
                    clearable
                    emit-value
                    map-options
                    outlined
                    stack-label
                    dark
                    class="cleaning-field"
                  />
                </div>
              </template>

              <!-- Column names -->
              <template v-else-if="entry.step === 'column_names'">
                <q-select
                  v-model="entry.config.style"
                  :options="columnNameStyleOptions"
                  label="Naming style"
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
                <div class="text-body2 text-grey-6 q-mt-sm">
                  Example: <code class="cleaning-code">Customer ID</code> →
                  <code class="cleaning-code">customer_id</code>
                </div>
              </template>

              <!-- Data types -->
              <template v-else-if="entry.step === 'dtypes'">
                <q-checkbox
                  v-model="entry.config.auto_detect"
                  label="Auto-detect types (numbers, dates, booleans from strings)"
                  dark
                  class="cleaning-check"
                />
                <div class="text-body2 text-grey-5 q-mt-sm">
                  Manual overrides run after auto-detect when both are on.
                </div>
                <div
                  v-for="(ov, oi) in entry.config.overrides"
                  :key="`ov-${oi}`"
                  class="row q-col-gutter-md q-mt-md items-end"
                >
                  <div class="col-12 col-sm-5">
                    <q-select
                      v-model="ov.column"
                      :options="columnOptions"
                      label="Column"
                      emit-value
                      map-options
                      outlined
                      stack-label
                      dark
                      class="cleaning-field"
                    />
                  </div>
                  <div class="col-12 col-sm-5">
                    <q-select
                      v-model="ov.target_type"
                      :options="dtypeTargetOptions"
                      label="Target type"
                      emit-value
                      map-options
                      outlined
                      stack-label
                      dark
                      class="cleaning-field"
                    />
                  </div>
                  <div class="col-auto q-pb-sm">
                    <q-btn
                      flat
                      round
                      icon="remove"
                      color="grey-5"
                      padding="sm"
                      aria-label="Remove override"
                      @click="removeDtypeOverride(entry, oi)"
                    />
                  </div>
                </div>
                <q-btn
                  flat
                  no-caps
                  icon="add"
                  label="Add type override"
                  class="q-mt-md"
                  padding="sm md"
                  @click="addDtypeOverride(entry)"
                />
              </template>

              <!-- Outliers -->
              <template v-else-if="entry.step === 'outliers'">
                <q-select
                  v-model="entry.config.mode"
                  :options="outlierModeOptions"
                  label="What to do with outliers"
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
                <q-select
                  v-model="entry.config.columns"
                  :options="columnOptions"
                  label="Numeric columns (optional)"
                  hint="Leave empty and the backend can infer numeric columns."
                  multiple
                  use-chips
                  clearable
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
                <div class="row q-col-gutter-md q-mt-sm">
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model.number="entry.config.iqr_multiplier"
                      type="number"
                      label="IQR multiplier"
                      outlined
                      stack-label
                      dark
                      step="0.1"
                      hint="Common default: 1.5"
                      class="cleaning-field"
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model.number="entry.config.z_threshold"
                      type="number"
                      label="Z-score threshold"
                      outlined
                      stack-label
                      dark
                      step="0.5"
                      hint="Used for Z-score flagging (e.g. 3)"
                      class="cleaning-field"
                    />
                  </div>
                </div>
              </template>

              <!-- Value mapping -->
              <template v-else-if="entry.step === 'value_mapping'">
                <div
                  v-for="(mapRow, mi) in entry.config.mappings"
                  :key="`map-${mi}`"
                  class="mapping-row column q-gutter-md q-mb-lg"
                >
                  <div class="row q-col-gutter-md items-end">
                    <div class="col-12 col-sm-4">
                      <q-select
                        v-model="mapRow.column"
                        :options="columnOptions"
                        label="Column"
                        hint="Clear to use backend default (often all string columns)."
                        emit-value
                        map-options
                        clearable
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </div>
                    <div class="col-12 col-sm-5">
                      <q-input
                        :model-value="fromListDisplay(mapRow.from)"
                        label="Values to replace"
                        hint="Comma-separated, e.g. yes, y, true, 1"
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                        @update:model-value="(v) => setFromList(mapRow, v)"
                      />
                    </div>
                    <div class="col-12 col-sm-2">
                      <q-input
                        v-model="mapRow.to"
                        label="Replace with"
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </div>
                    <div class="col-auto q-pb-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove mapping"
                        @click="entry.config.mappings.splice(mi, 1)"
                      />
                    </div>
                  </div>
                </div>
                <q-btn
                  flat
                  no-caps
                  icon="add"
                  label="Add mapping rule"
                  padding="sm md"
                  @click="addMappingRow(entry)"
                />
              </template>

              <!-- Validation -->
              <template v-else-if="entry.step === 'validation'">
                <q-select
                  v-model="entry.config.invalid_action"
                  :options="invalidActionOptions"
                  label="If a row breaks a rule"
                  emit-value
                  map-options
                  outlined
                  stack-label
                  dark
                  class="cleaning-field"
                />
                <div
                  v-for="(rule, ri) in entry.config.rules"
                  :key="`rule-${ri}`"
                  class="validation-rule column q-gutter-md q-mt-lg q-pt-md"
                >
                  <div class="row q-col-gutter-md items-end">
                    <div class="col-12 col-sm-4">
                      <q-select
                        v-model="rule.column"
                        :options="columnOptions"
                        label="Column"
                        emit-value
                        map-options
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </div>
                    <div class="col-12 col-sm-4">
                      <q-select
                        v-model="rule.rule_type"
                        :options="validationRuleTypeOptions"
                        label="Rule type"
                        emit-value
                        map-options
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                        @update:model-value="onValidationRuleTypeChange(rule)"
                      />
                    </div>
                    <div class="col-auto q-pb-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove rule"
                        @click="entry.config.rules.splice(ri, 1)"
                      />
                    </div>
                  </div>
                  <div
                    v-if="rule.rule_type === 'between'"
                    class="row q-col-gutter-md"
                  >
                    <div class="col-12 col-sm-6">
                      <q-input
                        v-model.number="rule.min"
                        type="number"
                        label="Min"
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </div>
                    <div class="col-12 col-sm-6">
                      <q-input
                        v-model.number="rule.max"
                        type="number"
                        label="Max"
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </div>
                  </div>
                  <div
                    v-if="rule.rule_type === 'contains'"
                  >
                    <q-input
                      v-model="rule.value"
                      label="Must contain"
                      outlined
                      stack-label
                      dark
                      class="cleaning-field"
                    />
                  </div>
                  <div
                    v-if="rule.rule_type === 'gt' || rule.rule_type === 'gte'"
                  >
                    <q-input
                      v-model.number="rule.value"
                      type="number"
                      label="Threshold"
                      outlined
                      stack-label
                      dark
                      class="cleaning-field"
                    />
                  </div>
                </div>
                <q-btn
                  flat
                  no-caps
                  icon="add"
                  label="Add validation rule"
                  class="q-mt-md"
                  padding="sm md"
                  @click="addValidationRule(entry)"
                />
              </template>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <div class="row justify-end q-mt-md">
        <q-btn
          color="primary"
          label="Apply cleaning pipeline"
          icon="cleaning_services"
          unelevated
          padding="sm lg"
          :loading="applying"
          @click="handleApply"
        />
      </div>

      <template v-if="nodeItem?.response_data?.html_table">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs q-mt-md">
          <q-icon
            name="cleaning_services"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Cleaned result</span>
        </div>
        <div class="table-container q-mt-xs">
          <div v-html="sanitizedTable" />
        </div>
      </template>

      <div
        v-if="nodeItem?.response_data?.stats"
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
                Cleaned dataset statistics
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="nodeItem.response_data.stats.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column names</q-item-label>
              <q-item-label class="text-caption">
                {{ nodeItem.response_data.stats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div
        v-if="!nodeItem?.response_data?.html_table && !nodeItem?.response_data?.stats"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="playlist_add_check"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply the pipeline to preview the cleaned table here after the backend runs this node.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'CleaningNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);

const stepLabels = {
  duplicates: 'Remove duplicates',
  missing_values: 'Handle missing values',
  text_clean: 'Clean text fields',
  column_names: 'Standardize column names',
  dtypes: 'Fix data types',
  outliers: 'Handle outliers',
  value_mapping: 'Replace / normalize values',
  validation: 'Validate data rules',
};

const duplicateModeOptions = [
  { label: 'Full row — all columns must match', value: 'all' },
  { label: 'Subset — only selected columns', value: 'subset' },
];

const missingStrategyOptions = [
  { label: 'Drop rows with any missing cell', value: 'drop_rows' },
  { label: 'Drop columns past a null threshold', value: 'drop_columns' },
  { label: 'Fill with column mean (numeric)', value: 'fill_mean' },
  { label: 'Fill with median (numeric)', value: 'fill_median' },
  { label: 'Fill with mode', value: 'fill_mode' },
  { label: 'Fill with a constant', value: 'fill_constant' },
  { label: 'Forward fill', value: 'ffill' },
  { label: 'Backward fill', value: 'bfill' },
];

const caseOptions = [
  { label: 'No case change', value: 'none' },
  { label: 'Lowercase', value: 'lower' },
  { label: 'Uppercase', value: 'upper' },
];

const columnNameStyleOptions = [
  { label: 'snake_case', value: 'snake_case' },
  { label: 'lower + underscores', value: 'lower_underscore' },
];

const dtypeTargetOptions = [
  { label: 'Integer', value: 'int' },
  { label: 'Float', value: 'float' },
  { label: 'Datetime', value: 'datetime' },
  { label: 'Boolean', value: 'bool' },
  { label: 'String', value: 'string' },
];

const outlierModeOptions = [
  { label: 'Remove outside IQR', value: 'remove_iqr' },
  { label: 'Winsorize (cap at IQR)', value: 'winsorize_iqr' },
  { label: 'Flag by Z-score', value: 'flag_zscore' },
];

const invalidActionOptions = [
  { label: 'Drop row', value: 'drop' },
  { label: 'Flag row (extra column)', value: 'flag' },
  { label: 'Send to error output', value: 'error_output' },
];

const validationRuleTypeOptions = [
  { label: 'Between min and max', value: 'between' },
  { label: 'Text contains', value: 'contains' },
  { label: 'Greater than', value: 'gt' },
  { label: 'Greater or equal', value: 'gte' },
];

function defaultPipeline() {
  return [
    {
      step: 'duplicates',
      enabled: false,
      config: {
        mode: 'all',
        subset_columns: [],
      },
    },
    {
      step: 'missing_values',
      enabled: false,
      config: {
        strategy: 'fill_mean',
        drop_columns_max_null_fraction: 0.5,
        fill_constant_value: '0',
      },
    },
    {
      step: 'text_clean',
      enabled: false,
      config: {
        trim_whitespace: false,
        case_normalization: 'none',
        remove_special_characters: false,
        standardize_spacing: false,
        columns: [],
      },
    },
    {
      step: 'column_names',
      enabled: false,
      config: {
        style: 'snake_case',
      },
    },
    {
      step: 'dtypes',
      enabled: false,
      config: {
        auto_detect: false,
        overrides: [],
      },
    },
    {
      step: 'outliers',
      enabled: false,
      config: {
        mode: 'remove_iqr',
        columns: [],
        iqr_multiplier: 1.5,
        z_threshold: 3,
      },
    },
    {
      step: 'value_mapping',
      enabled: false,
      config: {
        mappings: [],
      },
    },
    {
      step: 'validation',
      enabled: false,
      config: {
        invalid_action: 'drop',
        rules: [],
      },
    },
  ];
}

function clonePipeline(src) {
  return JSON.parse(JSON.stringify(src));
}

function mergePipelineFromSaved(saved) {
  const base = defaultPipeline();
  if (!Array.isArray(saved)) return base;
  return base.map((def) => {
    const found = saved.find((s) => s && s.step === def.step);
    if (!found) return clonePipeline([def])[0];
    const merged = {
      ...def,
      enabled: Boolean(found.enabled),
      config: { ...def.config, ...found.config },
    };
    if (def.step === 'duplicates' && Array.isArray(found.config?.subset_columns)) {
      merged.config.subset_columns = [...found.config.subset_columns];
    }
    if (def.step === 'text_clean' && Array.isArray(found.config?.columns)) {
      merged.config.columns = [...found.config.columns];
    }
    if (def.step === 'dtypes' && Array.isArray(found.config?.overrides)) {
      merged.config.overrides = found.config.overrides.map((o) => ({
        column: o.column ?? null,
        target_type: o.target_type ?? 'string',
      }));
    }
    if (def.step === 'outliers' && Array.isArray(found.config?.columns)) {
      merged.config.columns = [...found.config.columns];
    }
    if (def.step === 'value_mapping' && Array.isArray(found.config?.mappings)) {
      merged.config.mappings = found.config.mappings.map((m) => ({
        column: m.column ?? null,
        from: Array.isArray(m.from) ? [...m.from] : [],
        to: m.to != null ? String(m.to) : '',
      }));
    }
    if (def.step === 'validation' && Array.isArray(found.config?.rules)) {
      merged.config.rules = found.config.rules.map((r) => ({
        column: r.column ?? null,
        rule_type: r.rule_type ?? 'between',
        min: r.min,
        max: r.max,
        value: r.value,
      }));
    }
    return merged;
  });
}

const pipeline = ref(defaultPipeline());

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
  () => Boolean(sourceNodeItem.value?.response_data?.html_table),
);

const sanitizedUpstreamTable = computed(() => {
  const html = sourceNodeItem.value?.response_data?.html_table;
  if (!html) return '';
  return DOMPurify.sanitize(html);
});

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const sanitizedTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

watch(
  () => props.nodeItemId,
  (id) => {
    if (id == null) return;
    const item = editorStore.node_items.find((n) => n.id === id);
    const saved = item?.formData?.cleaning_pipeline;
    pipeline.value = Array.isArray(saved) ? mergePipelineFromSaved(saved) : defaultPipeline();
  },
  { immediate: true },
);

watch(availableColumns, (cols) => {
  pipeline.value.forEach((entry) => {
    if (entry.step === 'duplicates' && entry.config.mode === 'subset') {
      entry.config.subset_columns = (entry.config.subset_columns || []).filter(
        (c) => cols.includes(c),
      );
    }
    if (entry.step === 'text_clean') {
      entry.config.columns = (entry.config.columns || []).filter((c) => cols.includes(c));
    }
    if (entry.step === 'outliers') {
      entry.config.columns = (entry.config.columns || []).filter((c) => cols.includes(c));
    }
    if (entry.step === 'dtypes') {
      entry.config.overrides = (entry.config.overrides || []).filter(
        (o) => !o.column || cols.includes(o.column),
      );
    }
    if (entry.step === 'value_mapping') {
      (entry.config.mappings || []).forEach((m) => {
        if (m.column && !cols.includes(m.column)) m.column = null;
      });
    }
    if (entry.step === 'validation') {
      (entry.config.rules || []).forEach((r) => {
        if (r.column && !cols.includes(r.column)) r.column = null;
      });
    }
  });
});

function addDtypeOverride(entry) {
  entry.config.overrides.push({
    column: availableColumns.value[0] ?? null,
    target_type: 'string',
  });
}

function removeDtypeOverride(entry, index) {
  entry.config.overrides.splice(index, 1);
}

function addMappingRow(entry) {
  entry.config.mappings.push({
    column: null,
    from: ['yes', 'y', 'true'],
    to: 'true',
  });
}

function fromListDisplay(from) {
  if (!Array.isArray(from)) return '';
  return from.join(', ');
}

function setFromList(mapRow, raw) {
  const parts = String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  mapRow.from = parts;
}

function addValidationRule(entry) {
  entry.config.rules.push({
    column: availableColumns.value[0] ?? null,
    rule_type: 'between',
    min: 0,
    max: 120,
    value: '',
  });
}

function onValidationRuleTypeChange(rule) {
  if (rule.rule_type === 'between') {
    rule.min = rule.min ?? 0;
    rule.max = rule.max ?? 120;
  }
  if (rule.rule_type === 'contains') {
    rule.value = rule.value ?? '@';
  }
  if (rule.rule_type === 'gt' || rule.rule_type === 'gte') {
    rule.value = rule.value ?? 0;
  }
}

async function handleApply() {
  const dup = pipeline.value.find((s) => s.step === 'duplicates');
  if (
    dup?.enabled
    && dup.config?.mode === 'subset'
    && (!Array.isArray(dup.config.subset_columns) || dup.config.subset_columns.length === 0)
  ) {
    $q.notify({
      type: 'warning',
      message: 'Duplicates by column: pick at least one column, or switch to full-row duplicates.',
    });
    return;
  }

  applying.value = true;
  try {
    const cleaningPipeline = clonePipeline(pipeline.value);
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      cleaning_pipeline: cleaningPipeline,
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Cleaning pipeline saved' });
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Failed to save cleaning configuration' });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.cleaning-node-container {
  min-height: 0;
}

.cleaning-pipeline-scroll {
  flex: 1 1 auto;
  min-height: min(360px, 42vh);
  max-height: min(72vh, 780px);
  overflow-x: hidden;
  overflow-y: auto;
  padding: 12px 6px 20px 4px;
  margin-bottom: 4px;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.22);
  -webkit-overflow-scrolling: touch;
}

.cleaning-step-card {
  background: rgba(15, 23, 42, 0.58);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.2)) !important;
}

.cleaning-step-card__section {
  padding: 18px 20px 22px;
}

.cleaning-step-card__title {
  color: var(--enp-text-heading, #f1f5f9);
  line-height: 1.35;
  letter-spacing: 0.01em;
  min-width: 0;
}

.cleaning-step-card__header {
  border-bottom: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  padding-bottom: 14px;
}

.cleaning-step-card__controls {
  padding-top: 6px;
}

.cleaning-field :deep(.q-field__control) {
  min-height: 46px;
}

.cleaning-field :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(148, 163, 184, 0.38);
}

.cleaning-field :deep(.q-field__native),
.cleaning-field :deep(.q-field__input) {
  font-size: 15px;
}

.cleaning-check :deep(.q-checkbox__label) {
  font-size: 14px;
  line-height: 1.45;
  padding-top: 2px;
}

.cleaning-code {
  font-size: 13px;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(2, 6, 23, 0.45);
  color: var(--enp-code, #cbd5e1);
}

.upstream-preview__heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}

.cleaning-pipeline-intro {
  line-height: 1.35;
}

.mapping-row {
  padding: 12px 0 4px;
  border-bottom: 1px dashed var(--enp-border-fine, rgba(148, 163, 184, 0.14));
}

.mapping-row:last-of-type {
  border-bottom: none;
}

.validation-rule {
  border-top: 1px solid var(--enp-border-fine, rgba(148, 163, 184, 0.14));
}
</style>

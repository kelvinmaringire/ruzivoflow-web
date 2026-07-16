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
        Connect this node to a table that has already run (Read CSV / Excel / JSON, Get API,
        Schema Editor, Filter, or similar) so column names and a preview are available.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-lg">
        <q-icon
          name="cleaning_services"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Enable only the cleaning steps you need. Changes are saved when you apply;
          enabled steps run in order from top to bottom on the server.
        </p>
      </div>

      <div
        v-if="runRequired"
        class="cleaning-run-banner q-mb-md"
      >
        <q-icon
          name="info_outline"
          size="sm"
          class="q-mr-xs"
        />
        <span class="text-body2">
          Connected to upstream data. Apply cleaning to run the configured steps.
        </span>
        <q-spinner-dots
          v-if="applying"
          color="primary"
          size="1.25em"
          class="q-ml-sm"
        />
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          panel-key="cleaning-input"
          title="Dataset preview"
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

      <div class="q-mb-md">
        <q-card
          flat
          bordered
          class="cleaning-overview-shell"
        >
          <q-list class="cleaning-overview-list">
            <q-expansion-item
              v-for="entry in pipeline"
              :key="entry.step"
              v-model="stepExpanded[entry.step]"
              dense
              expand-separator
            >
              <template #header>
                <q-item-section avatar>
                  <q-icon :name="STEP_META[entry.step].icon" />
                </q-item-section>
                <q-item-section>
                  <q-item-label>{{ STEP_META[entry.step].label }}</q-item-label>
                  <q-item-label caption>
                    {{ stepExpansionCaption(entry) }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div
                    class="row items-center no-wrap q-gutter-xs"
                    @click.stop
                  >
                    <q-toggle
                      :model-value="entry.enabled === true"
                      color="primary"
                      dense
                      aria-label="Include this step when the workflow runs"
                      @update:model-value="(v) => setStepEnabled(entry, v)"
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
                </q-item-section>
              </template>

              <q-card
                flat
                bordered
                class="cleaning-step-card q-ma-sm"
              >
                <q-card-section class="cleaning-step-card__section">
                  <div class="column q-gutter-md">
                    <template v-if="entry.step === 'duplicates'">
                      <q-select
                        v-model="entry.config.mode"
                        :options="duplicateModeOptions"
                        label="Mode"
                        emit-value
                        map-options
                        dense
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
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </template>

                    <template v-else-if="entry.step === 'missing_values'">
                      <q-select
                        v-model="entry.config.strategy"
                        :options="missingStrategyOptions"
                        :hint="missingStrategyHint(entry.config.strategy)"
                        label="Strategy"
                        emit-value
                        map-options
                        dense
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
                        dense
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
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </template>

                    <template v-else-if="entry.step === 'text_clean'">
                      <p class="text-body2 text-grey-5 q-mb-none">
                        Clean values inside cells (letter case, spacing, symbols). Does not rename
                        column headers — use <strong>Rename column headers</strong> for that.
                      </p>
                      <q-checkbox
                        v-model="entry.config.trim_whitespace"
                        label="Trim leading and trailing whitespace"
                        dark
                        class="cleaning-check"
                      />
                      <q-select
                        v-model="entry.config.case_normalization"
                        :options="caseOptions"
                        label="Letter case"
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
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
                        label="Columns to clean (optional)"
                        hint="Leave empty to clean all text columns. Pick names to limit this step."
                        multiple
                        use-chips
                        clearable
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </template>

                    <template v-else-if="entry.step === 'column_names'">
                      <p class="text-body2 text-grey-5 q-mb-none">
                        Rename column headers only (for example
                        <code class="cleaning-code">Customer ID</code>
                        →
                        <code class="cleaning-code">customer_id</code>).
                        Does not change cell values.
                      </p>
                      <q-select
                        v-model="entry.config.style"
                        :options="columnNameStyleOptions"
                        label="Naming style"
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                    </template>

                    <template v-else-if="entry.step === 'outliers'">
                      <q-select
                        v-model="entry.config.mode"
                        :options="outlierModeOptions"
                        label="What to do with outliers"
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                      <q-select
                        v-model="entry.config.columns"
                        :options="columnOptions"
                        label="Numeric columns (optional)"
                        hint="Leave empty to automatically pick numeric columns."
                        multiple
                        use-chips
                        clearable
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                      <div class="cleaning-inline-row row q-col-gutter-sm items-end q-mt-xs">
                        <div class="cleaning-inline-row__half">
                          <q-input
                            v-model.number="entry.config.iqr_multiplier"
                            type="number"
                            label="IQR multiplier (how strict outlier detection is)"
                            dense
                            outlined
                            stack-label
                            dark
                            step="0.1"
                            hint="Higher keeps more rows; lower removes more extremes. Default 1.5."
                            class="cleaning-field"
                          />
                        </div>
                        <div class="cleaning-inline-row__half">
                          <q-input
                            v-model.number="entry.config.z_threshold"
                            type="number"
                            label="Z-score threshold (how far from average counts as unusual)"
                            dense
                            outlined
                            stack-label
                            dark
                            step="0.5"
                            hint="Standard deviations from average before flagging. Example: 3."
                            class="cleaning-field"
                          />
                        </div>
                      </div>
                    </template>

                    <template v-else-if="entry.step === 'value_mapping'">
                      <p class="text-body2 text-grey-5 q-mb-sm q-mt-none">
                        Map messy labels to one value per rule. Leave column empty to apply
                        across all text columns.
                      </p>
                      <div
                        v-for="(mapRow, mi) in entry.config.mappings"
                        :key="`map-${mi}`"
                        class="mapping-row row q-col-gutter-sm items-end q-mb-md"
                      >
                        <div class="mapping-row__column">
                          <q-select
                            v-model="mapRow.column"
                            :options="columnOptions"
                            label="Column"
                            emit-value
                            map-options
                            clearable
                            dense
                            outlined
                            stack-label
                            dark
                            class="cleaning-field"
                          />
                        </div>
                        <div class="mapping-row__from">
                          <q-input
                            :model-value="fromListDisplay(mapRow.from)"
                            label="Values to replace"
                            dense
                            outlined
                            stack-label
                            dark
                            class="cleaning-field"
                            @update:model-value="(v) => setFromList(mapRow, v)"
                          />
                        </div>
                        <div class="mapping-row__to">
                          <q-input
                            v-model="mapRow.to"
                            label="Replace with"
                            dense
                            outlined
                            stack-label
                            dark
                            class="cleaning-field"
                          />
                        </div>
                        <div class="mapping-row__remove col-auto q-pb-xs">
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
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add mapping rule"
                        padding="sm md"
                        @click="addMappingRow(entry)"
                      />
                    </template>

                    <template v-else-if="entry.step === 'validation'">
                      <q-select
                        v-model="entry.config.invalid_action"
                        :options="invalidActionOptions"
                        label="If a row breaks a rule"
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="cleaning-field"
                      />
                      <div
                        v-for="(rule, ri) in entry.config.rules"
                        :key="`rule-${ri}`"
                        class="validation-rule q-mt-md q-pt-md"
                      >
                        <div class="cleaning-inline-row row q-col-gutter-sm items-end q-mb-sm">
                          <div class="cleaning-inline-row__grow">
                            <q-select
                              v-model="rule.column"
                              :options="columnOptions"
                              label="Column"
                              emit-value
                              map-options
                              dense
                              outlined
                              stack-label
                              dark
                              class="cleaning-field"
                            />
                          </div>
                          <div class="cleaning-inline-row__grow">
                            <q-select
                              v-model="rule.rule_type"
                              :options="validationRuleTypeOptions"
                              label="Rule type"
                              emit-value
                              map-options
                              dense
                              outlined
                              stack-label
                              dark
                              class="cleaning-field"
                              @update:model-value="onValidationRuleTypeChange(rule)"
                            />
                          </div>
                          <div class="col-auto q-pb-xs">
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
                          class="cleaning-inline-row row q-col-gutter-sm items-end"
                        >
                          <div class="cleaning-inline-row__half">
                            <q-input
                              v-model.number="rule.min"
                              type="number"
                              label="Min"
                              dense
                              outlined
                              stack-label
                              dark
                              class="cleaning-field"
                            />
                          </div>
                          <div class="cleaning-inline-row__half">
                            <q-input
                              v-model.number="rule.max"
                              type="number"
                              label="Max"
                              dense
                              outlined
                              stack-label
                              dark
                              class="cleaning-field"
                            />
                          </div>
                        </div>
                        <div v-if="rule.rule_type === 'contains'">
                          <q-input
                            v-model="rule.value"
                            label="Must contain"
                            dense
                            outlined
                            stack-label
                            dark
                            class="cleaning-field"
                          />
                        </div>
                        <div v-if="rule.rule_type === 'gt' || rule.rule_type === 'gte'">
                          <q-input
                            v-model.number="rule.value"
                            type="number"
                            label="Threshold"
                            dense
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
            </q-expansion-item>
          </q-list>
        </q-card>
      </div>

      <div class="row justify-end q-mb-md">
        <q-btn
          color="primary"
          label="Apply cleaning"
          icon="cleaning_services"
          dense
          unelevated
          :loading="applying"
          :disable="!hasUpstreamData"
          @click="handleApply()"
        />
      </div>

      <div class="cleaned-preview">
        <PlotlyTablePreview
          v-if="hasResultTable"
          panel-key="cleaning-result"
          title="Cleaned dataset preview"
          :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="applying"
          :loading="applying"
        />
        <template v-else-if="hasUpstreamTable">
          <PlotlyTablePreview
            panel-key="cleaning-result-pending"
            title="Cleaned dataset preview"
            :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          />
          <div class="cleaning-run-hint text-caption q-mt-xs">
            Showing upstream copy — apply cleaning to run the configured steps.
          </div>
        </template>
        <div
          v-else
          class="editor-node-placeholder cleaned-preview__empty"
        >
          <q-icon
            name="playlist_add_check"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected input node, then apply cleaning to preview results here.
          </div>
        </div>
        <div
          v-if="resultStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ resultStatsSummary }}
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, reactive,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';
import {
  DUPLICATE_MODE_OPTIONS as duplicateModeOptions,
  MISSING_STRATEGY_OPTIONS as missingStrategyOptions,
  CASE_OPTIONS as caseOptions,
  COLUMN_NAME_STYLE_OPTIONS as columnNameStyleOptions,
  OUTLIER_MODE_OPTIONS as outlierModeOptions,
  INVALID_ACTION_OPTIONS as invalidActionOptions,
  VALIDATION_RULE_TYPE_OPTIONS as validationRuleTypeOptions,
  defaultCleaningPipeline,
  mergeCleaningPipelineFromSaved,
  pruneCleaningPipelineForColumns,
  buildCleaningFormData,
  validateCleaningPipeline,
  cleaningPipelineSnapshot,
  cleaningStepExpansionCaption as stepExpansionCaption,
  missingStrategyHint,
} from './utils/cleaningPipeline';

defineOptions({ name: 'CleaningNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const lastPersistedSnapshot = ref('');

const STEP_META = {
  duplicates: { label: 'Remove duplicates', icon: 'filter_none' },
  missing_values: { label: 'Handle missing values', icon: 'indeterminate_check_box' },
  text_clean: { label: 'Clean cell text values', icon: 'text_fields' },
  column_names: { label: 'Rename column headers', icon: 'view_column' },
  outliers: { label: 'Handle outliers', icon: 'show_chart' },
  value_mapping: { label: 'Replace / normalize values', icon: 'swap_horiz' },
  validation: { label: 'Validate data rules', icon: 'rule' },
};

const stepExpanded = reactive(
  Object.fromEntries(Object.keys(STEP_META).map((step) => [step, false])),
);

const pipeline = ref(defaultCleaningPipeline());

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

const runRequired = computed(() => {
  if (!hasUpstreamData.value) return false;
  if (!hasResultTable.value) return true;
  return cleaningPipelineSnapshot(pipeline.value) !== lastPersistedSnapshot.value;
});

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

const upstreamStatsSummary = computed(() => statsSummary(sourceNodeItem.value));
const resultStatsSummary = computed(() => statsSummary(nodeItem.value));

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

async function handleApply() {
  if (!nodeItem.value || applying.value) return;

  const validationError = validateCleaningPipeline(pipeline.value);
  if (validationError) {
    $q.notify({ type: 'warning', message: validationError });
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = buildCleaningFormData(pipeline.value, nodeItem.value.id);
    await editorStore.editNodeItemFormData(nodeItem.value);
    lastPersistedSnapshot.value = cleaningPipelineSnapshot(pipeline.value);
    $q.notify({ type: 'positive', message: 'Cleaning applied successfully' });
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply cleaning',
      timeout: detail && detail.length > 80 ? 8000 : 4000,
    });
  } finally {
    applying.value = false;
  }
}

function setStepEnabled(entry, enabled) {
  entry.enabled = enabled === true;
}

watch(
  () => props.nodeItemId,
  () => {
    const item = nodeItem.value;
    if (!item) return;
    const saved = item.formData?.cleaning_pipeline;
    const nextPipeline = Array.isArray(saved)
      ? mergeCleaningPipelineFromSaved(saved)
      : defaultCleaningPipeline();
    pipeline.value = nextPipeline;
    lastPersistedSnapshot.value = cleaningPipelineSnapshot(nextPipeline);
  },
  { immediate: true },
);

watch(availableColumns, (cols) => {
  pipeline.value = pruneCleaningPipelineForColumns(pipeline.value, cols);
});

function addMappingRow(entry) {
  entry.config.mappings.push({
    column: null,
    from: ['yes', 'y', 'true'],
    to: 'true',
  });
}

function fromListDisplay(from) {
  return Array.isArray(from) ? from.join(', ') : '';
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

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    pipeline.value = defaultCleaningPipeline();
    Object.keys(stepExpanded).forEach((step) => {
      stepExpanded[step] = false;
    });
  },
  buildFormPayload: () => buildCleaningFormData(
    defaultCleaningPipeline(),
    nodeItem.value.id,
  ),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.cleaning-run-banner {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(56, 189, 248, 0.08);
  color: var(--enp-text, #e2e8f0);
}

.cleaning-run-hint {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty,
.cleaned-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}

.cleaning-overview-shell {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: visible;
}

.cleaning-overview-list :deep(.q-expansion-item__content) {
  overflow: visible;
}

.cleaning-step-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: visible;
}

.cleaning-step-card__section {
  padding: 14px 16px 18px;
}

.cleaning-field :deep(.q-field__control) {
  min-height: 40px;
}

.cleaning-field :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(148, 163, 184, 0.38);
}

.cleaning-field :deep(.q-field__label) {
  font-size: 11px;
}

.cleaning-field :deep(.q-field__native),
.cleaning-field :deep(.q-field__input) {
  font-size: 14px;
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

.mapping-row {
  flex-wrap: nowrap;
  padding: 8px 0 4px;
  border-bottom: 1px dashed var(--enp-border-fine, rgba(148, 163, 184, 0.14));
}

.mapping-row:last-of-type {
  border-bottom: none;
}

.mapping-row__column {
  flex: 0 1 28%;
  min-width: 88px;
}

.mapping-row__from {
  flex: 1 1 42%;
  min-width: 100px;
}

.mapping-row__to {
  flex: 0 1 22%;
  min-width: 72px;
}

.mapping-row__remove {
  flex: 0 0 auto;
}

.cleaning-inline-row {
  flex-wrap: nowrap;
}

.cleaning-inline-row__half {
  flex: 1 1 50%;
  min-width: 0;
}

.cleaning-inline-row__grow {
  flex: 1 1 0;
  min-width: 88px;
}

.validation-rule {
  border-top: 1px solid var(--enp-border-fine, rgba(148, 163, 184, 0.14));
}
</style>

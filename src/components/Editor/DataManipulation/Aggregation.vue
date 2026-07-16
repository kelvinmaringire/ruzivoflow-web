<template>
  <div class="editor-node-panel aggregation-node-container">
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
        Connect this node to a table from an earlier step (Read JSON, Read CSV, Read Excel, Schema
        Editor, Filter, Cleaning, or similar) so column names appear for grouping and metrics.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="functions"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Group and summarize columns, or build a pivot table. Add optional calculated
          columns first, then choose group-by keys and aggregation rules. Apply to preview
          the result.
        </p>
      </div>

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

      <div class="column q-gutter-md">
        <q-btn-toggle
          v-model="aggregationMode"
          spread
          no-caps
          unelevated
          toggle-color="primary"
          color="grey-9"
          text-color="grey-3"
          :options="modeToggleOptions"
          class="aggregation-mode-toggle"
        />

        <div class="text-subtitle2 text-weight-medium row items-center q-mb-xs q-mt-sm">
          <q-icon
            name="calculate"
            size="sm"
            class="q-mr-xs"
          />
          Calculated columns (optional)
        </div>
        <div class="text-caption text-grey-5 q-mb-sm">
          Add new columns from a formula first (e.g. unit_price * quantity).
          Then pick them in the rules below — they are not in the source table yet.
        </div>
        <div
          v-for="(row, idx) in customExpressions"
          :key="'expr-' + idx"
          class="aggregation-rule q-mb-xs"
        >
          <div class="aggregation-rule__row row items-center no-wrap q-col-gutter-sm">
            <div class="aggregation-rule__field aggregation-rule__field--name">
              <q-input
                v-model="row.output_column"
                label="New column name"
                dense
                filled
                dark
                hide-bottom-space
              />
            </div>
            <div class="aggregation-rule__field">
              <q-input
                v-model="row.expression"
                label="Expression"
                dense
                filled
                dark
                hide-bottom-space
              />
            </div>
            <div class="aggregation-rule__actions row items-center no-wrap">
              <q-btn
                flat
                round
                dense
                icon="remove"
                color="negative"
                aria-label="Remove expression"
                @click="removeExpression(idx)"
              >
                <q-tooltip>Remove expression</q-tooltip>
              </q-btn>
              <q-btn
                v-if="idx === customExpressions.length - 1"
                flat
                round
                dense
                icon="add"
                color="primary"
                aria-label="Add expression"
                @click="addExpression"
              >
                <q-tooltip>Add expression</q-tooltip>
              </q-btn>
            </div>
          </div>
        </div>
        <q-btn
          v-if="customExpressions.length === 0"
          flat
          dense
          color="primary"
          icon="add"
          label="Add calculated column"
          class="q-mb-md"
          @click="addExpression"
        />

        <!-- Standard GROUP BY -->
        <template v-if="aggregationMode === 'groupby'">
          <q-select
            v-model="groupBy"
            :options="columnOptions"
            label="Group by"
            multiple
            use-chips
            emit-value
            map-options
            dense
            filled
            dark
            hint="Pick the columns that identify each group. Rows that match are combined."
          >
            <template #prepend>
              <q-icon name="account_tree" />
            </template>
            <template #append>
              <q-btn
                flat
                dense
                size="sm"
                label="Clear"
                @click="groupBy = []"
              />
            </template>
          </q-select>

          <div class="text-subtitle2 text-weight-medium row items-center q-mb-xs">
            <q-icon
              name="functions"
              size="sm"
              class="q-mr-xs"
            />
            Aggregation rules
          </div>
          <div class="text-caption q-mb-sm text-grey-5">
            Add a rule for each total or average you want.
            <span v-if="calculatedColumnNames.length">
              Calculated columns appear in the list as “(calculated)”.
            </span>
          </div>

          <div
            v-for="(rule, idx) in aggregationRules"
            :key="idx"
            class="aggregation-rule"
          >
            <div class="aggregation-rule__row row items-center no-wrap q-col-gutter-sm">
              <div class="aggregation-rule__field">
                <q-select
                  v-model="rule.column"
                  :options="columnOptions"
                  label="Column"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  clearable
                  hide-bottom-space
                />
              </div>
              <div class="aggregation-rule__field aggregation-rule__field--op">
                <q-select
                  v-model="rule.operation"
                  :options="OPERATIONS"
                  label="Operation"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  hide-bottom-space
                />
              </div>
              <div class="aggregation-rule__field">
                <q-input
                  v-model="rule.output_column"
                  label="Output name"
                  dense
                  filled
                  dark
                  clearable
                  hide-bottom-space
                />
              </div>
              <div class="aggregation-rule__actions row items-center no-wrap">
                <q-btn
                  v-if="aggregationRules.length > 1"
                  flat
                  round
                  dense
                  icon="remove"
                  color="negative"
                  aria-label="Remove rule"
                  @click="removeRule(idx)"
                >
                  <q-tooltip>Remove rule</q-tooltip>
                </q-btn>
                <q-btn
                  v-if="idx === aggregationRules.length - 1"
                  flat
                  round
                  dense
                  icon="add"
                  color="primary"
                  aria-label="Add rule"
                  @click="addRule"
                >
                  <q-tooltip>Add rule</q-tooltip>
                </q-btn>
              </div>
            </div>
          </div>
        </template>

        <!-- Pivot mode -->
        <template v-else>
          <div class="text-caption q-mb-sm text-grey-5">
            Pick what goes down the rows, what goes across the columns (optional),
            and which numbers to add up or average.
          </div>
          <q-select
            v-model="pivotRows"
            :options="columnOptions"
            label="Rows (index)"
            multiple
            use-chips
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="view_list" />
            </template>
          </q-select>
          <q-select
            v-model="pivotColumns"
            :options="columnOptions"
            label="Columns (optional)"
            multiple
            use-chips
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="view_week" />
            </template>
          </q-select>
          <q-select
            v-model="pivotValues"
            :options="columnOptions"
            label="Values"
            multiple
            use-chips
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="calculate" />
            </template>
          </q-select>
          <q-select
            v-model="pivotAggfunc"
            :options="OPERATIONS"
            label="Aggregate for values"
            emit-value
            map-options
            dense
            filled
            dark
          />
        </template>

        <q-separator dark />

        <div class="text-subtitle2 text-weight-medium q-mb-xs">
          After aggregation (optional)
        </div>
        <q-input
          v-model="postAggregationFilter"
          label="Filter expression"
          dense
          filled
          dark
          clearable
          hide-bottom-space
          hint="Python-style on result columns, e.g. sales_sum > 10000 or country == 'SA'"
        >
          <template #prepend>
            <q-icon name="filter_list" />
          </template>
        </q-input>

        <div
          v-if="sortSectionHint"
          class="aggregation-post__hint text-caption q-mt-sm q-mb-xs"
        >
          {{ sortSectionHint }}
        </div>
        <div class="row q-col-gutter-sm items-center no-wrap aggregation-inline-row">
          <div class="aggregation-inline-row__field">
            <q-select
              v-model="sortColumn"
              :options="sortColumnOptions"
              label="Sort by column"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hide-bottom-space
            >
              <template #prepend>
                <q-icon name="sort" />
              </template>
            </q-select>
          </div>
          <div class="aggregation-inline-row__field aggregation-inline-row__field--narrow">
            <q-select
              v-model="sortOrder"
              :options="sortOrderOptions"
              label="Order"
              emit-value
              map-options
              dense
              filled
              dark
              hide-bottom-space
              :disable="!sortColumn"
            />
          </div>
          <div class="aggregation-inline-row__field aggregation-inline-row__field--narrow">
            <q-input
              v-model.number="limitRows"
              type="number"
              label="Limit rows"
              dense
              filled
              dark
              clearable
              hide-bottom-space
              :min="1"
            >
              <template #prepend>
                <q-icon name="vertical_align_top" />
              </template>
            </q-input>
          </div>
        </div>

        <q-expansion-item
          v-model="advancedOpen"
          dense
          dark
          icon="tune"
          label="Advanced"
          header-class="aggregation-advanced-header"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <div class="text-weight-medium q-mb-xs">
              Time buckets (optional)
            </div>
            <div class="text-caption text-grey-5 q-mb-sm">
              Summarize by day, week, or month using a date column, along with your Group by picks.
            </div>
            <div
              v-if="timeBucketSectionHint"
              class="aggregation-post__hint text-caption q-mb-xs"
            >
              {{ timeBucketSectionHint }}
            </div>
            <div class="row q-col-gutter-sm items-center no-wrap aggregation-inline-row">
              <div class="aggregation-inline-row__field">
                <q-select
                  v-model="timeBucketColumn"
                  :options="timeBucketColumnOptions"
                  label="Date column"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  clearable
                  hide-bottom-space
                />
              </div>
              <div class="aggregation-inline-row__field aggregation-inline-row__field--narrow">
                <q-select
                  v-model="timeBucket"
                  :options="timeBucketOptions"
                  label="Period"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  hide-bottom-space
                  :disable="!timeBucketColumn"
                />
              </div>
            </div>
          </q-card>
        </q-expansion-item>

        <div class="row justify-end q-mt-sm">
          <q-btn
            color="primary"
            label="Apply aggregation"
            icon="check_circle"
            dense
            unelevated
            :disable="!canApply"
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <div class="upstream-preview q-mt-md">
        <PlotlyTablePreview
          v-if="hasResultTable"
          title="Aggregated result"
          :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="applying"
          :loading="applying"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="analytics"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Apply aggregation to preview the grouped dataset here.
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
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';
import {
  AGGREGATION_OPERATIONS as OPERATIONS,
  defaultAggregationRule,
  defaultAggregationState,
  parseAggregationFormData,
  buildAggregationFormData,
  canApplyAggregation,
  getTimeBucketEligibleColumnNames,
  getCalculatedColumnNames,
  getReferencedOffUpstreamColumns,
  inferAggregatedOutputColumns,
} from './utils/aggregationPipeline';

defineOptions({ name: 'AggregationNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const aggregationMode = ref('groupby');
const groupBy = ref([]);
const aggregationRules = ref([defaultAggregationRule()]);
const postAggregationFilter = ref('');
const sortColumn = ref(null);
const sortOrder = ref('asc');
const limitRows = ref(null);
const applying = ref(false);
const advancedOpen = ref(false);

const pivotRows = ref([]);
const pivotColumns = ref([]);
const pivotValues = ref([]);
const pivotAggfunc = ref('sum');

const customExpressions = ref([]);
const timeBucketColumn = ref(null);
const timeBucket = ref('day');

const modeToggleOptions = [
  { label: 'Group by', value: 'groupby' },
  { label: 'Pivot', value: 'pivot' },
];

const sortOrderOptions = [
  { label: 'Ascending', value: 'asc' },
  { label: 'Descending', value: 'desc' },
];

const timeBucketOptions = [
  { label: 'Daily', value: 'day' },
  { label: 'Weekly', value: 'week' },
  { label: 'Monthly', value: 'month' },
];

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

const aggregationState = computed(() => ({
  aggregationMode: aggregationMode.value,
  groupBy: groupBy.value,
  aggregationRules: aggregationRules.value,
  postAggregationFilter: postAggregationFilter.value,
  sortColumn: sortColumn.value,
  sortOrder: sortOrder.value,
  limitRows: limitRows.value,
  pivotRows: pivotRows.value,
  pivotColumns: pivotColumns.value,
  pivotValues: pivotValues.value,
  pivotAggfunc: pivotAggfunc.value,
  customExpressions: customExpressions.value,
  timeBucketColumn: timeBucketColumn.value,
  timeBucket: timeBucket.value,
}));

const timeBucketEligibleNames = computed(() => getTimeBucketEligibleColumnNames(
  sourceNodeItem.value?.response_data?.stats,
));

const timeBucketColumnOptions = computed(() => {
  const eligible = timeBucketEligibleNames.value;
  const cols = eligible == null
    ? [...availableColumns.value]
    : availableColumns.value.filter((c) => eligible.includes(c));
  const opts = cols.map((col) => ({ label: col, value: col }));
  const seen = new Set(cols);
  const cur = typeof timeBucketColumn.value === 'string' ? timeBucketColumn.value.trim() : '';
  if (cur && !seen.has(cur)) {
    let suffix = '(not in preview)';
    if (eligible != null && eligible.length > 0 && !eligible.includes(cur)) {
      suffix = '(preview types: not date/time — this column may be rejected)';
    } else if (eligible != null && eligible.length === 0) {
      suffix = '(no date/time types in preview — this column may be rejected)';
    }
    opts.push({ label: `${cur} ${suffix}`, value: cur });
    seen.add(cur);
  }
  return opts;
});

const timeBucketSectionHint = computed(() => {
  const eligible = timeBucketEligibleNames.value;
  if (eligible == null) {
    return 'Column types were not detected — pick the date column yourself; bad choices are caught when you apply.';
  }
  if (eligible.length === 0) {
    return 'No date or time columns in the preview. Clear this or fix the source data.';
  }
  return '';
});

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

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

/**
 * Upstream preview columns drive the picker list. Saved or in-progress choices that are not in
 * that preview are still shown (backend remains the strict validator on execute).
 */
const calculatedColumnNames = computed(() => getCalculatedColumnNames(aggregationState.value));

const referencedOffUpstreamColumns = computed(() => getReferencedOffUpstreamColumns(
  aggregationState.value,
  availableColumns.value,
));

const columnOptions = computed(() => {
  const opts = availableColumns.value.map((col) => ({ label: col, value: col }));
  const seen = new Set(availableColumns.value);

  calculatedColumnNames.value.forEach((col) => {
    if (!seen.has(col)) {
      opts.push({ label: `${col} (calculated)`, value: col });
      seen.add(col);
    }
  });

  referencedOffUpstreamColumns.value.forEach((col) => {
    if (!seen.has(col)) {
      opts.push({ label: `${col} (not in preview)`, value: col });
      seen.add(col);
    }
  });
  return opts;
});

const inferredAggregatedOutputColumns = computed(() => inferAggregatedOutputColumns(
  aggregationState.value,
));

const sortColumnOptions = computed(() => {
  const opts = [];
  const seen = new Set();
  const resultCols = nodeItem.value?.response_data?.stats?.column_names;
  const hasExecuted = Array.isArray(resultCols) && resultCols.length > 0;

  function add(col, label) {
    const key = typeof col === 'string' ? col.trim() : '';
    if (!key || seen.has(key)) return;
    seen.add(key);
    opts.push({ label: label || key, value: key });
  }

  if (hasExecuted) {
    resultCols.forEach((col) => add(col, col));
  }

  inferredAggregatedOutputColumns.value.forEach((col) => {
    add(col, hasExecuted ? col : `${col} (aggregated)`);
  });

  calculatedColumnNames.value.forEach((col) => {
    add(col, `${col} (calculated)`);
  });

  availableColumns.value.forEach((col) => {
    add(col, col);
  });

  const cur = typeof sortColumn.value === 'string' ? sortColumn.value.trim() : '';
  if (cur) add(cur, `${cur} (saved)`);

  return opts.length ? opts : columnOptions.value;
});

const sortSectionHint = computed(() => {
  const resultCols = nodeItem.value?.response_data?.stats?.column_names;
  if (Array.isArray(resultCols) && resultCols.length > 0) return '';
  if (inferredAggregatedOutputColumns.value.length > 0) {
    return 'Aggregated names are predicted from your rules; run Apply for the exact list.';
  }
  return '';
});

function addRule() {
  aggregationRules.value.push(defaultAggregationRule());
}

function removeRule(idx) {
  if (aggregationRules.value.length <= 1) return;
  aggregationRules.value.splice(idx, 1);
}

function addExpression() {
  customExpressions.value.push({ output_column: '', expression: '' });
}

function removeExpression(idx) {
  customExpressions.value.splice(idx, 1);
}

const canApply = computed(() => canApplyAggregation(aggregationState.value));

function applyAggregationState(state) {
  aggregationMode.value = state.aggregationMode;
  groupBy.value = [...state.groupBy];
  aggregationRules.value = state.aggregationRules.map((r) => ({ ...r }));
  postAggregationFilter.value = state.postAggregationFilter;
  sortColumn.value = state.sortColumn;
  sortOrder.value = state.sortOrder;
  limitRows.value = state.limitRows;
  pivotRows.value = [...state.pivotRows];
  pivotColumns.value = [...state.pivotColumns];
  pivotValues.value = [...state.pivotValues];
  pivotAggfunc.value = state.pivotAggfunc;
  customExpressions.value = state.customExpressions.map((e) => ({ ...e }));
  timeBucketColumn.value = state.timeBucketColumn;
  timeBucket.value = state.timeBucket;
  advancedOpen.value = state.advancedOpen;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    applyAggregationState(parseAggregationFormData(fd));
  },
  { immediate: true },
);

function buildFormPayload() {
  return buildAggregationFormData(aggregationState.value, nodeItem.value.id);
}

async function handleApply() {
  applying.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Aggregation applied successfully' });
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply aggregation',
      timeout: detail && detail.length > 80 ? 8000 : 4000,
    });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    applyAggregationState(defaultAggregationState());
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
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

.aggregation-rule {
  margin-bottom: 8px;
}

.aggregation-rule__row {
  flex-wrap: nowrap;
}

.aggregation-rule__field {
  flex: 1 1 0;
  min-width: 0;
}

.aggregation-rule__field--op {
  flex: 0 1 140px;
  max-width: 160px;
}

.aggregation-rule__field--name {
  flex: 0 1 180px;
  max-width: 200px;
}

.aggregation-rule__actions {
  flex: 0 0 auto;
}

.aggregation-inline-row {
  flex-wrap: nowrap;
}

.aggregation-post__hint {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.aggregation-inline-row__field {
  flex: 1 1 0;
  min-width: 0;
}

.aggregation-inline-row__field--narrow {
  flex: 0 1 140px;
  max-width: 160px;
}

.aggregation-mode-toggle {
  border-radius: 8px;
}

.aggregation-advanced-header {
  padding-left: 4px;
}

@media (max-width: 599px) {
  .aggregation-rule__row,
  .aggregation-inline-row {
    flex-wrap: wrap;
  }

  .aggregation-rule__field,
  .aggregation-rule__field--op,
  .aggregation-rule__field--name,
  .aggregation-inline-row__field,
  .aggregation-inline-row__field--narrow {
    flex: 1 1 100%;
    max-width: none;
  }
}
</style>

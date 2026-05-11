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
        Connect this node to a tabular upstream node (Read JSON, Read CSV, Read Excel, Select
        Columns, Filter, Cleaning, or similar) so column names appear for grouping and metrics.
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
          <span class="text-subtitle2 text-weight-medium">Source table</span>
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
            Run the upstream node to load its preview here.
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
            hint="Columns that define each group (SQL GROUP BY)."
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
            One row per metric: pick column, operation, and optionally rename the output column.
          </div>

          <q-list
            bordered
            separator
            dark
            dense
            class="rounded-borders aggregation-rules-list"
          >
            <q-item
              v-for="(rule, idx) in aggregationRules"
              :key="idx"
            >
              <q-item-section>
                <div class="row q-col-gutter-xs items-center">
                  <div class="col-12 col-sm-4">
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
                    />
                  </div>
                  <div class="col-12 col-sm-3">
                    <q-select
                      v-model="rule.operation"
                      :options="operationOptions"
                      label="Operation"
                      emit-value
                      map-options
                      dense
                      filled
                      dark
                    />
                  </div>
                  <div class="col-12 col-sm-4">
                    <q-input
                      v-model="rule.output_column"
                      label="Output name (optional)"
                      dense
                      filled
                      dark
                      clearable
                      hint="Leave empty for default (e.g. sales_sum)"
                    />
                  </div>
                  <div class="col-auto flex flex-center">
                    <q-btn
                      flat
                      round
                      dense
                      icon="delete"
                      color="negative"
                      :disable="aggregationRules.length <= 1"
                      @click="removeRule(idx)"
                    >
                      <q-tooltip>Remove rule</q-tooltip>
                    </q-btn>
                  </div>
                </div>
              </q-item-section>
            </q-item>
          </q-list>
          <q-btn
            flat
            dense
            color="primary"
            icon="add"
            label="Add rule"
            class="q-mt-xs"
            @click="addRule"
          />
        </template>

        <!-- Pivot mode -->
        <template v-else>
          <div class="text-caption q-mb-sm text-grey-5">
            Pivot layout: row keys, optional column keys, and value columns with one aggregate for
            all values (pandas pivot_table style).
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
            :options="operationOptions"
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
          hint="Python-style on result columns, e.g. sales_sum > 10000 or country == 'SA'"
        >
          <template #prepend>
            <q-icon name="filter_list" />
          </template>
        </q-input>

        <div class="row q-col-gutter-sm items-end">
          <div class="col-12 col-sm-6">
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
            >
              <template #prepend>
                <q-icon name="sort" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-3">
            <q-select
              v-model="sortOrder"
              :options="sortOrderOptions"
              label="Order"
              emit-value
              map-options
              dense
              filled
              dark
              :disable="!sortColumn"
            />
          </div>
          <div class="col-12 col-sm-3">
            <q-input
              v-model.number="limitRows"
              type="number"
              label="Limit rows (top N)"
              dense
              filled
              dark
              clearable
              :min="1"
              hint="Optional cap after sort"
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
              Custom columns before aggregation
            </div>
            <div class="text-caption text-grey-5 q-mb-sm">
              Evaluated in order; use upstream column names (e.g. price * quantity). Backend
              should evaluate safely (e.g. pandas.eval).
            </div>
            <q-list
              bordered
              separator
              dense
              dark
              class="rounded-borders q-mb-md"
            >
              <q-item
                v-for="(row, idx) in customExpressions"
                :key="'expr-' + idx"
              >
                <q-item-section>
                  <div class="row q-col-gutter-xs items-center">
                    <div class="col-12 col-sm-4">
                      <q-input
                        v-model="row.output_column"
                        label="New column name"
                        dense
                        filled
                        dark
                      />
                    </div>
                    <div class="col-12 col-sm-7">
                      <q-input
                        v-model="row.expression"
                        label="Expression"
                        dense
                        filled
                        dark
                      />
                    </div>
                    <div class="col-auto">
                      <q-btn
                        flat
                        round
                        dense
                        icon="delete"
                        color="negative"
                        @click="removeExpression(idx)"
                      />
                    </div>
                  </div>
                </q-item-section>
              </q-item>
            </q-list>
            <q-btn
              flat
              dense
              color="primary"
              icon="add"
              label="Add expression"
              class="q-mb-md"
              @click="addExpression"
            />

            <div class="text-weight-medium q-mb-xs">
              Time buckets (optional)
            </div>
            <div class="text-caption text-grey-5 q-mb-sm">
              Truncate a date/datetime column into periods and include that bucket in the grouping
              (with your Group by columns).
            </div>
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="timeBucketColumn"
                  :options="columnOptions"
                  label="Date column"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  clearable
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="timeBucket"
                  :options="timeBucketOptions"
                  label="Period"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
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

      <template v-if="nodeItem?.response_data?.html_table">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs q-mt-md">
          <q-icon
            name="analytics"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Aggregated result</span>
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
                Result statistics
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
          name="analytics"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply aggregation to preview the grouped dataset here.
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

defineOptions({ name: 'AggregationNodePanel' });

const OPERATIONS = [
  { label: 'Sum', value: 'sum' },
  { label: 'Mean', value: 'mean' },
  { label: 'Median', value: 'median' },
  { label: 'Min', value: 'min' },
  { label: 'Max', value: 'max' },
  { label: 'Count', value: 'count' },
  { label: 'N unique', value: 'nunique' },
  { label: 'Std dev', value: 'std' },
  { label: 'Variance', value: 'var' },
  { label: 'First', value: 'first' },
  { label: 'Last', value: 'last' },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const allowedOps = new Set(OPERATIONS.map((o) => o.value));

function emptyRule() {
  return { column: null, operation: 'sum', output_column: '' };
}

const aggregationMode = ref('groupby');
const groupBy = ref([]);
const aggregationRules = ref([emptyRule()]);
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

const operationOptions = OPERATIONS;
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

const sortColumnOptions = computed(() => {
  const resultCols = nodeItem.value?.response_data?.stats?.column_names;
  if (Array.isArray(resultCols) && resultCols.length > 0) {
    return resultCols.map((c) => ({ label: c, value: c }));
  }
  return columnOptions.value;
});

const sanitizedTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

function normalizeOperation(op) {
  if (!op || typeof op !== 'string') return 'sum';
  return allowedOps.has(op) ? op : 'sum';
}

function cloneRules(rules) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return [emptyRule()];
  }
  return rules.map((r) => ({
    column: typeof r.column === 'string' && r.column ? r.column : null,
    operation: normalizeOperation(r.operation),
    output_column: r.output_column != null && r.output_column !== '' ? String(r.output_column) : '',
  }));
}

function addRule() {
  aggregationRules.value.push(emptyRule());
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

const canApply = computed(() => {
  if (aggregationMode.value === 'pivot') {
    return pivotRows.value.length > 0
      && pivotValues.value.length > 0
      && Boolean(pivotAggfunc.value);
  }
  if (groupBy.value.length === 0) return false;
  return aggregationRules.value.some(
    (r) => r.column && allowedOps.has(r.operation),
  );
});

function pruneGroupBy(cols) {
  const set = new Set(cols);
  return groupBy.value.filter((c) => set.has(c));
}

function prunePivot(arr) {
  const set = new Set(availableColumns.value);
  return (arr || []).filter((c) => set.has(c));
}

watch(availableColumns, (cols) => {
  const set = new Set(cols);
  aggregationRules.value.forEach((r) => {
    if (r.column && !set.has(r.column)) r.column = null;
  });
  groupBy.value = pruneGroupBy(cols);
  pivotRows.value = prunePivot(pivotRows.value);
  pivotColumns.value = prunePivot(pivotColumns.value);
  pivotValues.value = prunePivot(pivotValues.value);
  if (timeBucketColumn.value && !set.has(timeBucketColumn.value)) {
    timeBucketColumn.value = null;
  }
});

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    aggregationMode.value = 'groupby';
    groupBy.value = [];
    aggregationRules.value = [emptyRule()];
    postAggregationFilter.value = '';
    sortColumn.value = null;
    sortOrder.value = 'asc';
    limitRows.value = null;
    pivotRows.value = [];
    pivotColumns.value = [];
    pivotValues.value = [];
    pivotAggfunc.value = 'sum';
    customExpressions.value = [];
    timeBucketColumn.value = null;
    timeBucket.value = 'day';
    return;
  }
  const mode = fd.aggregation_mode === 'pivot' ? 'pivot' : 'groupby';
  aggregationMode.value = mode;
  if (Array.isArray(fd.group_by)) {
    groupBy.value = fd.group_by.filter((c) => typeof c === 'string' && availableColumns.value.includes(c));
  } else {
    groupBy.value = [];
  }
  if (Array.isArray(fd.aggregation_rules)) {
    aggregationRules.value = cloneRules(fd.aggregation_rules);
  } else {
    aggregationRules.value = [emptyRule()];
  }
  postAggregationFilter.value = fd.post_aggregation_filter != null ? String(fd.post_aggregation_filter) : '';
  sortColumn.value = fd.sort_column && typeof fd.sort_column === 'string' ? fd.sort_column : null;
  sortOrder.value = fd.sort_descending ? 'desc' : 'asc';
  if (fd.limit_rows != null && fd.limit_rows !== '') {
    const n = Number(fd.limit_rows);
    limitRows.value = Number.isFinite(n) && n > 0 ? n : null;
  } else {
    limitRows.value = null;
  }
  if (Array.isArray(fd.pivot_rows)) {
    pivotRows.value = fd.pivot_rows.filter((c) => typeof c === 'string' && availableColumns.value.includes(c));
  } else {
    pivotRows.value = [];
  }
  if (Array.isArray(fd.pivot_columns)) {
    pivotColumns.value = fd.pivot_columns.filter((c) => typeof c === 'string' && availableColumns.value.includes(c));
  } else {
    pivotColumns.value = [];
  }
  if (Array.isArray(fd.pivot_values)) {
    pivotValues.value = fd.pivot_values.filter((c) => typeof c === 'string' && availableColumns.value.includes(c));
  } else {
    pivotValues.value = [];
  }
  if (fd.pivot_aggfunc) {
    pivotAggfunc.value = normalizeOperation(fd.pivot_aggfunc);
  } else {
    pivotAggfunc.value = 'sum';
  }
  if (Array.isArray(fd.custom_expressions)) {
    customExpressions.value = fd.custom_expressions
      .filter((e) => e && typeof e === 'object')
      .map((e) => ({
        output_column: e.output_column != null ? String(e.output_column) : '',
        expression: e.expression != null ? String(e.expression) : '',
      }));
  } else {
    customExpressions.value = [];
  }
  if (fd.time_bucket_column && typeof fd.time_bucket_column === 'string' && availableColumns.value.includes(fd.time_bucket_column)) {
    timeBucketColumn.value = fd.time_bucket_column;
  } else {
    timeBucketColumn.value = null;
  }
  const tb = fd.time_bucket;
  if (tb === 'week' || tb === 'month' || tb === 'day') {
    timeBucket.value = tb;
  } else {
    timeBucket.value = 'day';
  }
}

watch(
  () => ({
    fd: nodeItem.value?.formData,
    cols: availableColumns.value,
  }),
  ({ fd }) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

function buildFormPayload() {
  const rules = aggregationRules.value
    .filter((r) => r.column && allowedOps.has(r.operation))
    .map((r) => ({
      column: r.column,
      operation: r.operation,
      ...(r.output_column && String(r.output_column).trim()
        ? { output_column: String(r.output_column).trim() }
        : {}),
    }));

  const expressions = customExpressions.value
    .filter((e) => e.output_column?.trim() && e.expression?.trim())
    .map((e) => ({
      output_column: e.output_column.trim(),
      expression: e.expression.trim(),
    }));

  const payload = {
    node_item_id: nodeItem.value.id,
    aggregation_mode: aggregationMode.value,
    post_aggregation_filter: postAggregationFilter.value?.trim() || '',
    sort_column: sortColumn.value || null,
    sort_descending: sortOrder.value === 'desc',
    limit_rows: limitRows.value != null && limitRows.value !== '' && Number(limitRows.value) > 0
      ? Math.floor(Number(limitRows.value))
      : null,
    custom_expressions: expressions,
    time_bucket_column: timeBucketColumn.value || null,
    time_bucket: timeBucketColumn.value ? timeBucket.value : null,
  };

  if (aggregationMode.value === 'pivot') {
    payload.pivot_rows = [...pivotRows.value];
    payload.pivot_columns = [...pivotColumns.value];
    payload.pivot_values = [...pivotValues.value];
    payload.pivot_aggfunc = pivotAggfunc.value;
    payload.group_by = [];
    payload.aggregation_rules = [];
  } else {
    payload.group_by = [...groupBy.value];
    payload.aggregation_rules = rules;
    payload.pivot_rows = [];
    payload.pivot_columns = [];
    payload.pivot_values = [];
    payload.pivot_aggfunc = null;
  }

  return payload;
}

async function handleApply() {
  if (!canApply.value) {
    if (aggregationMode.value === 'groupby') {
      $q.notify({
        type: 'warning',
        message: 'Choose at least one group-by column and one complete aggregation rule.',
      });
    } else {
      $q.notify({
        type: 'warning',
        message: 'Pivot mode needs at least one row key and one value column.',
      });
    }
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Aggregation saved successfully' });
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Failed to save aggregation' });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.aggregation-rules-list :deep(.q-item) {
  padding-top: 10px;
  padding-bottom: 10px;
}

.aggregation-mode-toggle {
  border-radius: 8px;
}

.aggregation-advanced-header {
  padding-left: 4px;
}
</style>

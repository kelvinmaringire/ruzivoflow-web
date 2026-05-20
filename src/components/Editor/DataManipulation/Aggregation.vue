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
        Connect this node to a tabular upstream node (Read JSON, Read CSV, Read Excel, Schema
        Editor, Filter, Cleaning, or similar) so column names appear for grouping and metrics.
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
              :hint="sortColumnOptionsHint"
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
              (with your Group by columns). If upstream stats expose dtypes, only date/datetime-like
              columns are listed; otherwise every column is shown and the execution layer still
              validates types.
            </div>
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="timeBucketColumn"
                  :options="timeBucketColumnOptions"
                  :hint="timeBucketColumnFieldHint"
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

const upstreamStats = computed(() => sourceNodeItem.value?.response_data?.stats ?? null);

/**
 * Best-effort map of column name → dtype string from upstream stats (shape varies by backend).
 * Used only to narrow the time-bucket picker; execution still validates coercion.
 */
function buildDtypeColumnMap(stats) {
  if (!stats || typeof stats !== 'object') return null;
  const names = stats.column_names;
  const raw = stats.dtypes ?? stats.column_dtypes ?? stats.dtype_map;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (Array.isArray(raw) && Array.isArray(names) && raw.length === names.length) {
    const m = {};
    names.forEach((n, i) => {
      m[n] = raw[i];
    });
    return m;
  }
  return null;
}

function dtypeLooksTemporal(dtypeStr) {
  if (dtypeStr == null || typeof dtypeStr !== 'string') return false;
  const s = dtypeStr.toLowerCase();
  if (s.includes('timedelta')) return false;
  return s.includes('datetime') || s.includes('datetimetz') || s.includes('timestamp')
    || /\bdate\b/.test(s);
}

const timeBucketEligibleNames = computed(() => {
  const stats = upstreamStats.value;
  const map = buildDtypeColumnMap(stats);
  if (!map) return null;
  const names = stats?.column_names;
  if (!Array.isArray(names)) return null;
  return names.filter((n) => dtypeLooksTemporal(map[n]));
});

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
      suffix = '(preview dtypes: not date/datetime — backend may reject)';
    } else if (eligible != null && eligible.length === 0) {
      suffix = '(no date/datetime dtypes in preview — backend may reject)';
    }
    opts.push({ label: `${cur} ${suffix}`, value: cur });
    seen.add(cur);
  }
  return opts;
});

const timeBucketColumnFieldHint = computed(() => {
  const eligible = timeBucketEligibleNames.value;
  if (eligible == null) {
    return 'Upstream preview has no dtype map: any column is selectable; backend validates date parsing.';
  }
  if (eligible.length === 0) {
    return 'No date/datetime-like dtypes in upstream stats — clear this or fix upstream before applying.';
  }
  return 'Listed columns are date/datetime-like in upstream stats dtypes.';
});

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
  const stats = upstreamStats.value;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

/**
 * Upstream preview columns drive the picker list. Saved or in-progress choices that are not in
 * that preview are still shown (backend remains the strict validator on execute).
 */
const referencedOffUpstreamColumns = computed(() => {
  const upstream = new Set(availableColumns.value);
  const refs = new Set();
  function add(c) {
    if (typeof c === 'string' && c.trim() && !upstream.has(c)) refs.add(c.trim());
  }
  groupBy.value.forEach(add);
  pivotRows.value.forEach(add);
  pivotColumns.value.forEach(add);
  pivotValues.value.forEach(add);
  aggregationRules.value.forEach((r) => add(r.column));
  add(timeBucketColumn.value);
  return [...refs];
});

const columnOptions = computed(() => {
  const opts = availableColumns.value.map((col) => ({ label: col, value: col }));
  const seen = new Set(availableColumns.value);
  referencedOffUpstreamColumns.value.forEach((col) => {
    if (!seen.has(col)) {
      opts.push({ label: `${col} (not in preview)`, value: col });
      seen.add(col);
    }
  });
  return opts;
});

const inferredAggregationResultColumns = computed(() => {
  if (aggregationMode.value === 'pivot') {
    const rows = pivotRows.value
      .filter((c) => typeof c === 'string' && c.trim())
      .map((c) => c.trim());
    const aggf = pivotAggfunc.value || 'sum';
    const fromValues = pivotValues.value
      .filter((v) => typeof v === 'string' && v.trim())
      .map((v) => `${v.trim()}_${aggf}`);
    return [...new Set([...rows, ...fromValues])];
  }
  const out = [];
  groupBy.value.forEach((c) => {
    if (typeof c === 'string' && c.trim()) out.push(c.trim());
  });
  aggregationRules.value.forEach((r) => {
    if (!r.column || !allowedOps.has(r.operation)) return;
    const custom = r.output_column != null && String(r.output_column).trim();
    out.push(custom || `${r.column}_${r.operation}`);
  });
  return [...new Set(out)];
});

const sortColumnOptions = computed(() => {
  const resultCols = nodeItem.value?.response_data?.stats?.column_names;
  const fromExecution = Array.isArray(resultCols) && resultCols.length > 0;
  const names = fromExecution
    ? [...resultCols]
    : [...inferredAggregationResultColumns.value];
  if (names.length === 0) {
    return columnOptions.value;
  }
  const seen = new Set(names);
  const labelSuffix = fromExecution ? '' : ' (expected)';
  const opts = names.map((c) => ({ label: labelSuffix ? `${c}${labelSuffix}` : c, value: c }));
  const cur = typeof sortColumn.value === 'string' ? sortColumn.value.trim() : '';
  if (cur && !seen.has(cur)) {
    opts.push({ label: `${cur} (not in list)`, value: cur });
  }
  return opts;
});

const sortColumnOptionsHint = computed(() => {
  const resultCols = nodeItem.value?.response_data?.stats?.column_names;
  if (Array.isArray(resultCols) && resultCols.length > 0) return undefined;
  if (inferredAggregationResultColumns.value.length > 0) {
    return 'Predicted from current rules; run the node for exact names (pivot layouts vary).';
  }
  return 'Run this node to list result columns, or pick an upstream column for now.';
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

/** Backend reads `pivot_mode` / `pivotMode` only; not `aggregation_mode`. */
function pivotModeFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return false;
  const raw = fd.pivot_mode ?? fd.pivotMode;
  if (raw === true || raw === 1 || raw === '1' || raw === 'true') return true;
  if (raw === false || raw === 0 || raw === '0' || raw === 'false') return false;
  return fd.aggregation_mode === 'pivot';
}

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
  aggregationMode.value = pivotModeFromFormData(fd) ? 'pivot' : 'groupby';
  if (Array.isArray(fd.group_by)) {
    groupBy.value = fd.group_by.filter((c) => typeof c === 'string' && c.trim());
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
    pivotRows.value = fd.pivot_rows.filter((c) => typeof c === 'string' && c.trim());
  } else {
    pivotRows.value = [];
  }
  if (Array.isArray(fd.pivot_columns)) {
    pivotColumns.value = fd.pivot_columns.filter((c) => typeof c === 'string' && c.trim());
  } else {
    pivotColumns.value = [];
  }
  if (Array.isArray(fd.pivot_values)) {
    pivotValues.value = fd.pivot_values.filter((c) => typeof c === 'string' && c.trim());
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
  const rawCol = fd.time_bucket_column && typeof fd.time_bucket_column === 'string'
    ? fd.time_bucket_column.trim()
    : '';
  const tb = fd.time_bucket;
  const periodOk = tb === 'week' || tb === 'month' || tb === 'day';
  if (rawCol) {
    timeBucketColumn.value = rawCol;
    timeBucket.value = periodOk ? tb : 'day';
  } else {
    timeBucketColumn.value = null;
    timeBucket.value = 'day';
  }
}

/** Never send time_bucket without a non-empty column (matches backend guard). */
function resolvedTimeBucketPayload() {
  const col = typeof timeBucketColumn.value === 'string' && timeBucketColumn.value.trim()
    ? timeBucketColumn.value.trim()
    : null;
  if (!col) return { time_bucket_column: null, time_bucket: null };
  const p = timeBucket.value;
  const period = p === 'week' || p === 'month' || p === 'day' ? p : 'day';
  return { time_bucket_column: col, time_bucket: period };
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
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
    pivot_mode: aggregationMode.value === 'pivot',
    post_aggregation_filter: postAggregationFilter.value?.trim() || '',
    sort_column: sortColumn.value || null,
    sort_descending: sortOrder.value === 'desc',
    limit_rows: limitRows.value != null && limitRows.value !== '' && Number(limitRows.value) > 0
      ? Math.floor(Number(limitRows.value))
      : null,
    custom_expressions: expressions,
    ...resolvedTimeBucketPayload(),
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

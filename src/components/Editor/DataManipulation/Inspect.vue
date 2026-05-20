<template>
  <div class="editor-node-panel inspect-node-container">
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
        Schema Editor, Filter, or similar) so the backend can profile the dataset.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="inspect-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="analytics"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Read-only data profile — does not modify rows or columns. Downstream nodes receive
          the same table as upstream (<code>html_table</code> / <code>stats</code> pass through).
        </div>
      </q-banner>

      <div class="row items-center q-col-gutter-sm q-mb-md">
        <div class="col-auto q-ml-auto">
          <q-btn
            color="primary"
            label="Run inspection"
            icon="play_circle"
            dense
            unelevated
            :loading="running"
            @click="handleRunInspect"
          />
        </div>
      </div>

      <div class="upstream-preview q-mb-md">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="table_chart"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Dataset preview</span>
        </div>
        <div
          v-if="hasDataframePreview"
          class="table-container"
        >
          <div v-html="sanitizedDataframeTable" />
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
            Run the connected upstream node to load the table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div
        v-if="!hasProfile && !running"
        class="editor-node-placeholder q-mb-md"
      >
        <q-icon
          name="fact_check"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Click <strong>Run inspection</strong> to load the profile from the backend
          (<code>response_data.profile</code>).
        </div>
      </div>

      <template v-if="hasProfile">
        <!-- 1. Dataset overview -->
        <section class="inspect-section q-mb-md">
          <div class="inspect-section__title row items-center no-wrap q-mb-sm">
            <q-icon
              name="dashboard"
              size="sm"
              class="q-mr-xs"
            />
            <span class="text-subtitle2 text-weight-medium">Dataset overview</span>
          </div>
          <div class="row q-col-gutter-sm">
            <div
              v-for="card in overviewCards"
              :key="card.key"
              class="col-6 col-sm-4 col-md-3"
            >
              <q-card
                flat
                bordered
                class="inspect-metric-card"
              >
                <q-card-section class="q-pa-sm">
                  <div class="inspect-metric-card__label text-caption">
                    {{ card.label }}
                  </div>
                  <div class="inspect-metric-card__value text-subtitle1 text-weight-medium">
                    {{ card.value }}
                  </div>
                </q-card-section>
              </q-card>
            </div>
          </div>
        </section>

        <!-- 8. Warnings (prominent) -->
        <section
          v-if="warnings.length"
          class="inspect-section q-mb-md"
        >
          <div class="inspect-section__title row items-center no-wrap q-mb-sm">
            <q-icon
              name="warning_amber"
              size="sm"
              class="q-mr-xs"
            />
            <span class="text-subtitle2 text-weight-medium">Data quality warnings</span>
            <q-badge
              color="grey-8"
              class="q-ml-sm"
            >
              {{ warnings.length }}
            </q-badge>
          </div>
          <q-list
            dense
            bordered
            separator
            class="inspect-warnings-list"
          >
            <q-item
              v-for="(w, wi) in warnings"
              :key="wi"
            >
              <q-item-section avatar>
                <q-icon
                  :name="severityIcon(w.severity)"
                  :color="severityColor(w.severity)"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-weight-medium">
                  {{ w.message || w.code || 'Quality issue' }}
                </q-item-label>
                <q-item-label
                  v-if="w.explanation"
                  caption
                  class="q-mt-xs"
                >
                  {{ w.explanation }}
                </q-item-label>
                <q-item-label
                  v-if="warningColumns(w).length"
                  caption
                  class="q-mt-xs"
                >
                  Columns:
                  <span class="inspect-code-inline">{{ warningColumns(w).join(', ') }}</span>
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge
                  :color="severityColor(w.severity)"
                  :label="formatSeverity(w.severity)"
                />
              </q-item-section>
            </q-item>
          </q-list>
        </section>

        <!-- 2. Column inventory -->
        <q-expansion-item
          v-model="expanded.inventory"
          dense
          icon="view_column"
          label="Column inventory"
          :caption="columnInventoryCaption"
          class="inspect-expansion q-mb-sm"
        >
          <q-card
            flat
            bordered
            dark
            class="q-pa-sm"
          >
            <q-table
              :rows="columnRows"
              :columns="columnTableColumns"
              row-key="name"
              dense
              flat
              dark
              hide-pagination
              :pagination="{ rowsPerPage: 0 }"
              class="inspect-table"
            />
          </q-card>
        </q-expansion-item>

        <!-- 3. Type profiling -->
        <q-expansion-item
          v-if="typeProfilingRows.length"
          v-model="expanded.types"
          dense
          icon="category"
          label="Data type profiling"
          class="inspect-expansion q-mb-sm"
        >
          <q-card
            flat
            bordered
            dark
            class="q-pa-sm"
          >
            <q-table
              :rows="typeProfilingRows"
              :columns="typeTableColumns"
              row-key="name"
              dense
              flat
              dark
              hide-pagination
              :pagination="{ rowsPerPage: 0 }"
              class="inspect-table"
            />
          </q-card>
        </q-expansion-item>

        <!-- 4. Numeric analysis -->
        <q-expansion-item
          v-if="numericProfiles.length"
          v-model="expanded.numeric"
          dense
          icon="numbers"
          label="Numeric column analysis"
          class="inspect-expansion q-mb-sm"
        >
          <div class="column q-gutter-md q-pa-sm">
            <q-card
              v-for="num in numericProfiles"
              :key="num.column || num.name"
              flat
              bordered
              class="inspect-detail-card"
            >
              <q-card-section class="q-pb-xs">
                <div class="text-subtitle2 text-weight-medium">
                  {{ num.column || num.name }}
                </div>
              </q-card-section>
              <q-separator />
              <q-card-section class="q-pt-sm">
                <div class="row q-col-gutter-sm">
                  <div
                    v-for="stat in numericStatEntries(num)"
                    :key="stat.label"
                    class="col-6 col-sm-4 col-md-3"
                  >
                    <div class="text-caption text-grey-5">
                      {{ stat.label }}
                    </div>
                    <div class="text-body2">
                      {{ stat.value }}
                    </div>
                  </div>
                </div>
                <div
                  v-if="numericPercentiles(num).length"
                  class="q-mt-md"
                >
                  <div class="text-caption text-grey-5 q-mb-xs">
                    Percentiles
                  </div>
                  <div class="row q-col-gutter-xs">
                    <div
                      v-for="p in numericPercentiles(num)"
                      :key="p.label"
                      class="col-auto"
                    >
                      <q-chip
                        dense
                        size="sm"
                        class="inspect-chip"
                      >
                        {{ p.label }}: {{ p.value }}
                      </q-chip>
                    </div>
                  </div>
                </div>
                <div
                  v-if="(num.outliers || []).length"
                  class="q-mt-sm"
                >
                  <div class="text-caption text-grey-5 q-mb-xs">
                    Outliers ({{ num.outliers.length }})
                  </div>
                  <div class="inspect-outliers text-caption">
                    {{ formatOutlierPreview(num.outliers) }}
                  </div>
                </div>
              </q-card-section>
            </q-card>
          </div>
        </q-expansion-item>

        <!-- 5. Categorical / text -->
        <q-expansion-item
          v-if="categoricalProfiles.length"
          v-model="expanded.categorical"
          dense
          icon="text_fields"
          label="Categorical & text analysis"
          class="inspect-expansion q-mb-sm"
        >
          <div class="column q-gutter-md q-pa-sm">
            <q-card
              v-for="cat in categoricalProfiles"
              :key="cat.column || cat.name"
              flat
              bordered
              class="inspect-detail-card"
            >
              <q-card-section>
                <div class="row items-center q-mb-sm">
                  <span class="text-subtitle2 text-weight-medium col">
                    {{ cat.column || cat.name }}
                  </span>
                  <q-badge
                    v-if="cat.cardinality"
                    :color="cardinalityColor(cat.cardinality)"
                    :label="cat.cardinality"
                    class="q-ml-sm"
                  />
                  <span
                    v-if="cat.unique_count != null"
                    class="text-caption q-ml-sm"
                  >
                    {{ cat.unique_count }} unique
                  </span>
                </div>
                <q-table
                  v-if="(cat.top_values || []).length"
                  :rows="cat.top_values"
                  :columns="topValueColumns"
                  row-key="value"
                  dense
                  flat
                  dark
                  hide-pagination
                  :pagination="{ rowsPerPage: 10 }"
                  class="inspect-table"
                />
                <div
                  v-if="(cat.near_duplicates || []).length"
                  class="q-mt-sm text-caption"
                >
                  Near-duplicate categories:
                  <span
                    v-for="(nd, ni) in cat.near_duplicates"
                    :key="ni"
                    class="inspect-code-inline q-ml-xs"
                  >
                    {{ formatNearDuplicate(nd) }}
                  </span>
                </div>
              </q-card-section>
            </q-card>
          </div>
        </q-expansion-item>

        <!-- 6. Date / time -->
        <q-expansion-item
          v-if="datetimeProfiles.length"
          v-model="expanded.datetime"
          dense
          icon="event"
          label="Date & time analysis"
          class="inspect-expansion q-mb-sm"
        >
          <div class="column q-gutter-md q-pa-sm">
            <q-card
              v-for="dt in datetimeProfiles"
              :key="dt.column || dt.name"
              flat
              bordered
              class="inspect-detail-card"
            >
              <q-card-section>
                <div class="text-subtitle2 text-weight-medium q-mb-sm">
                  {{ dt.column || dt.name }}
                </div>
                <div class="row q-col-gutter-sm">
                  <div
                    v-for="entry in datetimeStatEntries(dt)"
                    :key="entry.label"
                    class="col-12 col-sm-6"
                  >
                    <div class="text-caption text-grey-5">
                      {{ entry.label }}
                    </div>
                    <div class="text-body2">
                      {{ entry.value }}
                    </div>
                  </div>
                </div>
              </q-card-section>
            </q-card>
          </div>
        </q-expansion-item>

        <!-- 7. Missing data -->
        <q-expansion-item
          v-if="hasMissingSection"
          v-model="expanded.missing"
          dense
          icon="grid_off"
          label="Missing data analysis"
          class="inspect-expansion q-mb-sm"
        >
          <div class="q-pa-sm column q-gutter-md">
            <div v-if="missingByColumn.length">
              <div class="text-caption text-grey-5 q-mb-sm">
                Missing by column (severity ranking)
              </div>
              <div
                v-for="row in missingByColumn"
                :key="row.column || row.name"
                class="inspect-missing-row q-mb-sm"
              >
                <div class="row items-center no-wrap q-mb-xs">
                  <span class="col text-body2">{{ row.column || row.name }}</span>
                  <span class="text-caption">{{ formatPct(row.null_pct ?? row.missing_pct) }}</span>
                </div>
                <q-linear-progress
                  :value="missingBarValue(row)"
                  :color="missingBarColor(row)"
                  track-color="grey-9"
                  rounded
                  size="8px"
                />
              </div>
            </div>

            <div
              v-if="missingHeatmapLayout"
              class="inspect-heatmap-wrap"
            >
              <div class="text-caption text-grey-5 q-mb-sm">
                Missing value heatmap
              </div>
              <div
                class="inspect-heatmap"
                :style="{ '--cols': missingHeatmapLayout.colCount }"
              >
                <div
                  v-for="cell in missingHeatmapLayout.cells"
                  :key="`${cell.row}-${cell.col}`"
                  class="inspect-heatmap__cell"
                  :style="heatmapCellStyle(cell)"
                  :title="heatmapCellTitle(cell)"
                />
              </div>
              <div class="text-caption text-grey-6 q-mt-xs">
                Darker cells indicate higher missing density (backend
                <code>profile.missing.heatmap</code>).
              </div>
            </div>

            <q-list
              v-if="missingLists.sparse_columns?.length || missingLists.empty_columns?.length"
              dense
              bordered
              class="inspect-lists"
            >
              <q-item v-if="missingLists.sparse_columns?.length">
                <q-item-section>
                  <q-item-label caption>Sparsely populated columns</q-item-label>
                  <q-item-label>{{ missingLists.sparse_columns.join(', ') }}</q-item-label>
                </q-item-section>
              </q-item>
              <q-item v-if="missingLists.empty_columns?.length">
                <q-item-section>
                  <q-item-label caption>Structurally empty columns</q-item-label>
                  <q-item-label>{{ missingLists.empty_columns.join(', ') }}</q-item-label>
                </q-item-section>
              </q-item>
            </q-list>

            <q-list
              v-if="imputationHints.length"
              dense
              bordered
              separator
              class="inspect-lists"
            >
              <q-item-label
                header
                class="text-caption"
              >
                Suggested imputation hints (optional)
              </q-item-label>
              <q-item
                v-for="(hint, hi) in imputationHints"
                :key="hi"
              >
                <q-item-section>
                  <q-item-label>{{ hint.column }}</q-item-label>
                  <q-item-label caption>
                    {{ hint.strategy }} — {{ hint.reason || hint.note || '' }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </div>
        </q-expansion-item>

      </template>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, reactive } from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'InspectNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const running = ref(false);
const expanded = reactive({
  inventory: true,
  types: false,
  numeric: false,
  categorical: false,
  datetime: false,
  missing: true,
});

function formatPct(v) {
  if (v == null || v === '') return '—';

  const n = Number(v);

  if (Number.isNaN(n)) return String(v);

  return `${n.toFixed(1)}%`;
}

function formatMemory(val) {
  if (val == null) return '—';

  const bytes = Number(val);
  if (Number.isNaN(bytes)) return String(val);

  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

function formatNumber(v) {
  if (v == null) return '—';
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  if (Math.abs(n) >= 1e6 || (Math.abs(n) < 0.001 && n !== 0)) return n.toExponential(3);
  return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/\.?0+$/, '');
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

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

/** Backend profile payload: `response_data.profile` (or legacy `data_profile`). */
const profile = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd || typeof rd !== 'object') return null;
  return rd.profile ?? rd.data_profile ?? null;
});

const hasProfile = computed(() => profile.value != null && typeof profile.value === 'object');

const overview = computed(() => profile.value?.overview ?? {});

const overviewCards = computed(() => {
  const o = overview.value;
  const fmt = (v, suffix = '') => (v == null || v === '' ? '—' : `${v}${suffix}`);
  return [
    { key: 'rows', label: 'Rows', value: fmt(o.row_count ?? o.rows) },
    { key: 'cols', label: 'Columns', value: fmt(o.column_count ?? o.columns) },
    { key: 'mem', label: 'Memory (approx.)', value: o.memory_mb != null ? `${o.memory_mb} MB` : '—' },
    { key: 'dup', label: 'Duplicate rows', value: fmt(o.duplicate_rows) },
    { key: 'miss', label: 'Missing values (total)', value: fmt(o.missing_values_total ?? o.missing_total) },
    {
      key: 'complete',
      label: 'Completeness',
      value: o.completeness_pct != null ? formatPct(o.completeness_pct) : '—',
    },
  ];
});

const columnRows = computed(() => {
  const cols = profile.value?.columns;
  if (Array.isArray(cols) && cols.length) return cols;
  return (availableColumns.value || []).map((name) => ({ name }));
});

const columnInventoryCaption = computed(() => {
  const n = columnRows.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'}` : 'No columns';
});

const columnTableColumns = [
  {
    name: 'name', label: 'Column', field: 'name', align: 'left', sortable: true,
  },
  {
    name: 'inferred_type',
    label: 'Inferred type',
    field: (r) => r.inferred_type ?? r.dtype_inferred ?? '—',
    align: 'left',
  },
  {
    name: 'actual_type',
    label: 'Stored type',
    field: (r) => r.actual_type ?? r.dtype_actual ?? r.dtype ?? '—',
    align: 'left',
  },
  {
    name: 'null_count',
    label: 'Nulls',
    field: (r) => r.null_count ?? r.missing_count ?? '—',
    align: 'right',
  },
  {
    name: 'null_pct',
    label: 'Null %',
    field: (r) => formatPct(r.null_pct ?? r.missing_pct),
    align: 'right',
  },
  {
    name: 'unique_count',
    label: 'Unique',
    field: (r) => r.unique_count ?? r.nunique ?? '—',
    align: 'right',
  },
  {
    name: 'memory',
    label: 'Memory',
    field: (r) => formatMemory(r.memory_bytes ?? r.memory_mb),
    align: 'right',
  },
];

const typeProfilingRows = computed(() => {
  const withName = (rows) => rows.map((r) => ({
    ...r,
    name: r.name ?? r.column,
  }));
  const explicit = profile.value?.type_profiling;
  if (Array.isArray(explicit) && explicit.length) return withName(explicit);
  return withName(columnRows.value.filter(
    (c) => c.type_mismatch
      || c.mixed_types
      || c.suggested_conversion
      || (c.inferred_type && c.actual_type && c.inferred_type !== c.actual_type),
  ));
});

const typeTableColumns = [
  {
    name: 'name',
    label: 'Column',
    field: (r) => r.name ?? r.column ?? '—',
    align: 'left',
  },
  {
    name: 'inferred',
    label: 'Inferred',
    field: (r) => r.inferred_type ?? '—',
    align: 'left',
  },
  {
    name: 'actual',
    label: 'Actual',
    field: (r) => r.actual_type ?? r.dtype ?? '—',
    align: 'left',
  },
  {
    name: 'mismatch',
    label: 'Mismatch',
    field: (r) => (r.type_mismatch ? 'Yes' : '—'),
    align: 'center',
  },
  {
    name: 'mixed',
    label: 'Mixed types',
    field: (r) => (r.mixed_types ? 'Warning' : '—'),
    align: 'center',
  },
  {
    name: 'suggested',
    label: 'Suggested conversion',
    field: (r) => r.suggested_conversion ?? '—',
    align: 'left',
  },
];

const numericProfiles = computed(() => {
  const p = profile.value;
  if (!p) return [];
  const list = p.numeric_columns ?? p.numeric ?? p.numeric_analysis;
  return Array.isArray(list) ? list : [];
});

const categoricalProfiles = computed(() => {
  const p = profile.value;
  if (!p) return [];
  const list = p.categorical_columns ?? p.categorical ?? p.text_columns;
  return Array.isArray(list) ? list : [];
});

const datetimeProfiles = computed(() => {
  const p = profile.value;
  if (!p) return [];
  const list = p.datetime_columns ?? p.datetime ?? p.date_columns;
  return Array.isArray(list) ? list : [];
});

const warnings = computed(() => {
  const w = profile.value?.warnings;
  return Array.isArray(w) ? w : [];
});

const missingSection = computed(() => profile.value?.missing ?? {});

const missingByColumn = computed(() => {
  const m = missingSection.value;
  const ranked = m.ranked_columns;
  const byCol = m.by_column ?? m.per_column;
  if (Array.isArray(byCol) && byCol.length) {
    if (Array.isArray(ranked) && ranked.length) {
      const order = new Map(ranked.map((c, i) => [c, i]));
      return [...byCol].sort((a, b) => {
        const ac = a.column ?? a.name;
        const bc = b.column ?? b.name;
        return (order.get(ac) ?? 999) - (order.get(bc) ?? 999);
      });
    }
    return byCol;
  }
  return columnRows.value
    .filter((c) => (c.null_pct ?? c.missing_pct) > 0)
    .map((c) => ({
      column: c.name,
      null_count: c.null_count,
      null_pct: c.null_pct ?? c.missing_pct,
    }))
    .sort((a, b) => (b.null_pct ?? 0) - (a.null_pct ?? 0));
});

const missingLists = computed(() => ({
  sparse_columns: missingSection.value.sparse_columns ?? [],
  empty_columns: missingSection.value.empty_columns ?? [],
}));

const imputationHints = computed(() => {
  const h = missingSection.value.imputation_hints ?? missingSection.value.imputation_suggestions;
  return Array.isArray(h) ? h : [];
});

/** 2D heatmap grid: row-major cells + column count for CSS grid layout. */
const missingHeatmapLayout = computed(() => {
  const hm = missingSection.value.heatmap;
  if (!hm) return null;

  const flattenMatrix = (matrix, columns = []) => {
    const colCount = matrix[0]?.length ?? 0;
    if (!colCount) return null;
    const cells = [];
    matrix.forEach((row, ri) => {
      row.forEach((val, ci) => {
        cells.push({
          row: ri,
          col: ci,
          column: columns[ci],
          density: val,
        });
      });
    });
    return {
      columns,
      colCount,
      rowCount: matrix.length,
      cells,
    };
  };

  if (Array.isArray(hm.columns) && Array.isArray(hm.values) && hm.values.length > 0) {
    return flattenMatrix(hm.values, hm.columns);
  }

  if (Array.isArray(hm) && hm.length > 0 && Array.isArray(hm[0])) {
    return flattenMatrix(hm);
  }

  if (Array.isArray(hm.cells) && hm.cells.length > 0) {
    const columns = Array.isArray(hm.columns) ? hm.columns : [];
    const colIndex = (c) => {
      if (c.col != null) return c.col;
      if (c.column_index != null) return c.column_index;
      if (c.column != null && columns.length) {
        const idx = columns.indexOf(c.column);
        return idx >= 0 ? idx : 0;
      }
      return 0;
    };

    let maxRow = 0;
    let maxCol = 0;
    hm.cells.forEach((c) => {
      if (c.row != null) maxRow = Math.max(maxRow, c.row);
      maxCol = Math.max(maxCol, colIndex(c));
    });

    const colCount = Math.max(maxCol + 1, columns.length);
    const rowCount = maxRow + 1;
    const matrix = Array.from({ length: rowCount }, () => Array(colCount).fill(0));

    hm.cells.forEach((c) => {
      const ri = c.row ?? 0;
      const ci = colIndex(c);
      matrix[ri][ci] = c.density ?? c.value ?? c.missing_pct ?? 0;
    });

    return flattenMatrix(matrix, columns);
  }

  return null;
});

const hasMissingSection = computed(() => (
  missingByColumn.value.length > 0
  || missingHeatmapLayout.value != null
  || missingLists.value.sparse_columns.length > 0
  || missingLists.value.empty_columns.length > 0
  || imputationHints.value.length > 0
));

const topValueColumns = [
  {
    name: 'value', label: 'Value', field: 'value', align: 'left',
  },
  {
    name: 'count', label: 'Count', field: 'count', align: 'right',
  },
  {
    name: 'pct',
    label: '%',
    field: (r) => formatPct(r.pct ?? r.percentage),
    align: 'right',
  },
];

const hasDataframePreview = computed(() => Boolean(
  nodeItem.value?.response_data?.html_table
  || sourceNodeItem.value?.response_data?.html_table,
));

const sanitizedDataframeTable = computed(() => {
  const html = nodeItem.value?.response_data?.html_table
    ?? sourceNodeItem.value?.response_data?.html_table;
  if (!html) return '';
  return DOMPurify.sanitize(html);
});

function formatSeverity(s) {
  const v = String(s || 'low').toLowerCase();
  return v.charAt(0).toUpperCase() + v.slice(1);
}

function severityColor(s) {
  const v = String(s || 'low').toLowerCase();
  if (v === 'high') return 'negative';
  if (v === 'medium') return 'warning';
  return 'info';
}

function severityIcon(s) {
  const v = String(s || 'low').toLowerCase();
  if (v === 'high') return 'error';
  if (v === 'medium') return 'warning';
  return 'info_outline';
}

function warningColumns(w) {
  if (Array.isArray(w.columns)) return w.columns;
  if (w.column) return [w.column];
  if (Array.isArray(w.affected_columns)) return w.affected_columns;
  return [];
}

function cardinalityColor(card) {
  const v = String(card || '').toLowerCase();
  if (v === 'high') return 'negative';
  if (v === 'medium') return 'warning';
  return 'positive';
}

function numericStatEntries(num) {
  const keys = [
    ['mean', 'Mean'],
    ['median', 'Median'],
    ['std', 'Std dev'],
    ['min', 'Min'],
    ['max', 'Max'],
  ];
  return keys
    .filter(([k]) => num[k] != null)
    .map(([k, label]) => ({ label, value: formatNumber(num[k]) }));
}

function numericPercentiles(num) {
  const p = num.percentiles ?? num;
  const map = [
    ['p5', 'P5'], ['p25', 'P25'], ['p50', 'P50'], ['p75', 'P75'], ['p95', 'P95'],
  ];
  return map
    .filter(([k]) => p[k] != null)
    .map(([k, label]) => ({ label, value: formatNumber(p[k]) }));
}

function formatOutlierPreview(outliers) {
  const slice = outliers.slice(0, 8);
  const parts = slice.map((o) => {
    if (typeof o === 'object' && o != null) {
      const val = o.value ?? o.val;
      const z = o.z_score != null ? ` (z=${formatNumber(o.z_score)})` : '';
      return `${val}${z}`;
    }
    return String(o);
  });
  const tail = outliers.length > 8 ? ` … +${outliers.length - 8} more` : '';
  return parts.join(', ') + tail;
}

function datetimeStatEntries(dt) {
  const entries = [];
  if (dt.min != null) entries.push({ label: 'Earliest', value: dt.min });
  if (dt.max != null) entries.push({ label: 'Latest', value: dt.max });
  if (dt.span != null) entries.push({ label: 'Span', value: dt.span });
  if (dt.date_range_span != null) entries.push({ label: 'Span', value: dt.date_range_span });
  if (dt.missing_invalid_count != null) {
    entries.push({ label: 'Missing / invalid dates', value: dt.missing_invalid_count });
  }
  if (dt.gap_detected != null) {
    entries.push({
      label: 'Irregular intervals',
      value: dt.gap_detected ? 'Detected' : 'None detected',
    });
  }
  if (dt.format_issues) {
    entries.push({ label: 'Format issues', value: String(dt.format_issues) });
  }
  return entries;
}

function formatNearDuplicate(nd) {
  if (Array.isArray(nd)) return nd.join(' ≈ ');
  if (typeof nd === 'object' && nd != null) {
    return `${nd.a ?? nd[0]} ≈ ${nd.b ?? nd[1]}`;
  }
  return String(nd);
}

function missingBarValue(row) {
  const pct = row.null_pct ?? row.missing_pct;
  if (pct == null) return 0;
  const n = Number(pct);
  if (Number.isNaN(n)) return 0;
  return n <= 1 ? n : n / 100;
}

function missingBarColor(row) {
  const v = missingBarValue(row);
  if (v >= 0.5) return 'negative';
  if (v >= 0.2) return 'warning';
  return 'primary';
}

function heatmapCellStyle(cell) {
  const d = Number(cell.density ?? cell.value ?? cell.missing_pct ?? 0);
  const norm = d <= 1 ? d : d / 100;
  const alpha = 0.15 + norm * 0.85;
  return {
    backgroundColor: `rgba(248, 113, 113, ${alpha})`,
  };
}

function heatmapCellTitle(cell) {
  const col = cell.column ?? '?';
  const row = cell.row != null ? ` row ${cell.row}` : '';
  const d = cell.density ?? cell.value ?? cell.missing_pct;
  return `${col}${row}: ${d}`;
}

async function handleRunInspect() {
  if (!nodeItem.value || !sourceNodeItem.value) {
    $q.notify({ type: 'warning', message: 'Connect and run an upstream node first' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      input_data: sourceNodeItem.value.response_data || {},
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Inspection complete' });
  } catch {
    $q.notify({ type: 'negative', message: 'Inspection failed' });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.inspect-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.inspect-node-banner :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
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

.inspect-section__title {
  color: var(--enp-text, #e2e8f0);
}

.inspect-metric-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  height: 100%;
}

.inspect-metric-card__label {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.65));
}

.inspect-metric-card__value {
  color: var(--enp-text-bright, #f1f5f9);
}

.inspect-expansion {
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: hidden;
}

.inspect-detail-card {
  background: rgba(2, 6, 23, 0.28);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.inspect-table :deep(th) {
  font-weight: 600;
}

.inspect-chip {
  background: rgba(15, 23, 42, 0.8) !important;
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.inspect-code-inline {
  font-family: Consolas, 'Courier New', monospace;
  font-size: 0.9em;
  color: var(--enp-code, #cbd5e1);
}

.inspect-warnings-list {
  border-radius: var(--enp-radius-sm, 10px);
  background: rgba(2, 6, 23, 0.28);
}

.inspect-missing-row {
  max-width: 100%;
}

.inspect-heatmap-wrap {
  overflow-x: auto;
}

.inspect-heatmap {
  display: grid;
  grid-template-columns: repeat(var(--cols, 1), 10px);
  gap: 2px;
  width: max-content;
}

.inspect-heatmap__cell {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.inspect-outliers {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
  word-break: break-word;
}

.inspect-lists {
  border-radius: var(--enp-radius-sm, 10px);
  background: rgba(2, 6, 23, 0.22);
}
</style>

<template>
  <div class="editor-node-panel schema-editor-container">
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
        Connect this node to a table that already ran (Read CSV / Excel / JSON, Filter,
        Filter, Cleaning, or similar) so column names and preview are available.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="schema-editor-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="schema"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Structural column transforms — rename, types, order, drop, duplicate, sort, rank,
          and derived columns. Use <strong>Cleaning</strong> for fixing bad values; use this
          node for schema-level changes.
        </div>
      </q-banner>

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

      <div class="schema-pipeline-intro text-body2 q-mb-md text-grey-5">
        Enable only the steps you need. The server runs them in a fixed order:
        rename → drop → duplicate → types → derived → reorder → sort → rank.
      </div>

      <div class="schema-pipeline-scroll">
        <div class="column q-gutter-lg q-pb-xl">
          <q-card
            v-for="(entry, idx) in displayPipeline"
            :key="entry.step"
            flat
            bordered
            class="schema-step-card"
          >
            <q-card-section class="schema-step-card__section">
              <div class="schema-step-card__header row items-start q-mb-md">
                <div class="text-subtitle1 text-weight-medium schema-step-card__title col">
                  {{ idx + 1 }}. {{ stepLabels[entry.step] }}
                </div>
                <div class="row items-center q-gutter-xs q-ml-sm flex-shrink-0">
                  <q-toggle
                    v-model="entry.enabled"
                    color="primary"
                    size="lg"
                    :aria-label="`Include ${stepLabels[entry.step]} when the workflow runs`"
                  />
                </div>
              </div>

              <div
                v-if="entry.enabled && (entry.step === 'sort' || entry.step === 'rank')"
                class="row q-gutter-md q-mb-sm"
              >
                <q-checkbox
                  v-model="entry.stable_sort"
                  label="Stable sort / ranking (deterministic ties)"
                  dark
                  class="schema-check"
                />
                <q-checkbox
                  v-model="entry.strict"
                  label="Strict mode (fail on invalid values)"
                  dark
                  class="schema-check"
                />
              </div>
              <q-checkbox
                v-else-if="entry.enabled"
                v-model="entry.strict"
                label="Strict mode (fail on invalid values)"
                dark
                class="schema-check q-mb-sm"
              />

              <div class="schema-step-card__controls column q-gutter-md">
                <!-- Rename -->
                <template v-if="entry.step === 'rename'">
                  <div
                    v-for="(row, ri) in entry.config.renames"
                    :key="`rename-${ri}`"
                    class="row q-col-gutter-md items-end"
                  >
                    <div class="col-12 col-sm-5">
                      <q-select
                        v-model="row.from"
                        :options="columnOptions"
                        label="Column"
                        emit-value
                        map-options
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-12 col-sm-5">
                      <q-input
                        v-model="row.to"
                        label="New name"
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-auto q-pb-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove rename"
                        @click="removeRename(entry, ri)"
                      />
                    </div>
                  </div>
                  <q-btn
                    flat
                    no-caps
                    icon="add"
                    label="Add rename"
                    padding="sm md"
                    @click="addRename(entry)"
                  />
                </template>

                <!-- Reorder -->
                <template v-else-if="entry.step === 'reorder'">
                  <div class="text-body2 text-grey-5 q-mb-sm">
                    Column order in the output table (top = leftmost).
                  </div>
                  <q-list
                    bordered
                    separator
                    dense
                    dark
                    class="schema-reorder-list rounded-borders"
                  >
                    <q-item
                      v-for="(col, ci) in entry.config.column_order"
                      :key="`order-${col}-${ci}`"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="drag_indicator"
                          class="text-grey-6"
                        />
                      </q-item-section>
                      <q-item-section>{{ col }}</q-item-section>
                      <q-item-section side>
                        <div class="row no-wrap">
                          <q-btn
                            flat
                            dense
                            round
                            icon="arrow_upward"
                            size="sm"
                            :disable="ci === 0"
                            aria-label="Move up"
                            @click="moveColumn(entry, ci, -1)"
                          />
                          <q-btn
                            flat
                            dense
                            round
                            icon="arrow_downward"
                            size="sm"
                            :disable="ci === entry.config.column_order.length - 1"
                            aria-label="Move down"
                            @click="moveColumn(entry, ci, 1)"
                          />
                        </div>
                      </q-item-section>
                    </q-item>
                  </q-list>
                  <q-btn
                    flat
                    no-caps
                    icon="refresh"
                    label="Reset to upstream order"
                    class="q-mt-sm"
                    padding="sm md"
                    @click="resetColumnOrder(entry)"
                  />
                </template>

                <!-- Drop -->
                <template v-else-if="entry.step === 'drop'">
                  <q-select
                    v-model="entry.config.columns"
                    :options="columnOptions"
                    label="Columns to remove"
                    multiple
                    use-chips
                    emit-value
                    map-options
                    outlined
                    stack-label
                    dark
                    class="schema-field"
                  />
                </template>

                <!-- Duplicate -->
                <template v-else-if="entry.step === 'duplicate'">
                  <div
                    v-for="(dup, di) in entry.config.duplicates"
                    :key="`dup-${di}`"
                    class="row q-col-gutter-md items-end q-mb-md"
                  >
                    <div class="col-12 col-sm-5">
                      <q-select
                        v-model="dup.column"
                        :options="columnOptions"
                        label="Source column"
                        emit-value
                        map-options
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-12 col-sm-5">
                      <q-input
                        v-model="dup.new_name"
                        label="Duplicate as"
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-auto q-pb-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove duplicate"
                        @click="removeDuplicate(entry, di)"
                      />
                    </div>
                  </div>
                  <q-btn
                    flat
                    no-caps
                    icon="add"
                    label="Add duplicate"
                    padding="sm md"
                    @click="addDuplicate(entry)"
                  />
                </template>

                <!-- Data types -->
                <template v-else-if="entry.step === 'dtypes'">
                  <q-checkbox
                    v-model="entry.config.auto_detect"
                    label="Auto-detect types from values"
                    dark
                    class="schema-check"
                  />
                  <q-checkbox
                    v-model="entry.config.force_conversion"
                    label="Force conversion (coerce where possible)"
                    dark
                    class="schema-check"
                  />
                  <q-select
                    v-model="entry.config.invalid_conversion"
                    :options="invalidConversionOptions"
                    label="Invalid conversion handling"
                    emit-value
                    map-options
                    outlined
                    stack-label
                    dark
                    class="schema-field"
                  />
                  <q-separator dark />
                  <div class="text-subtitle2 text-weight-medium">
                    String normalization (before type cast)
                  </div>
                  <q-checkbox
                    v-model="entry.config.trim_whitespace"
                    label="Trim leading and trailing whitespace"
                    dark
                    class="schema-check"
                  />
                  <q-select
                    v-model="entry.config.standardize_casing"
                    :options="caseOptions"
                    label="Standardize letter case"
                    emit-value
                    map-options
                    outlined
                    stack-label
                    dark
                    class="schema-field"
                  />
                  <q-separator dark />
                  <div class="text-subtitle2 text-weight-medium q-mb-sm">
                    Per-column type overrides
                  </div>
                  <div
                    v-for="(ov, oi) in entry.config.overrides"
                    :key="`dtype-${oi}`"
                    class="row q-col-gutter-md items-end q-mb-md"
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
                        class="schema-field"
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
                        class="schema-field"
                      />
                    </div>
                    <div class="col-auto q-pb-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove type override"
                        @click="removeDtypeOverride(entry, oi)"
                      />
                    </div>
                  </div>
                  <q-btn
                    flat
                    no-caps
                    icon="add"
                    label="Add type override"
                    padding="sm md"
                    @click="addDtypeOverride(entry)"
                  />
                </template>

                <!-- Sort -->
                <template v-else-if="entry.step === 'sort'">
                  <div
                    v-for="(sk, si) in entry.config.sort_keys"
                    :key="`sort-${si}`"
                    class="row q-col-gutter-md items-end q-mb-md"
                  >
                    <div class="col-12 col-sm-5">
                      <q-select
                        v-model="sk.column"
                        :options="columnOptions"
                        label="Sort by"
                        emit-value
                        map-options
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-12 col-sm-4">
                      <q-select
                        v-model="sk.ascending"
                        :options="sortDirectionOptions"
                        label="Direction"
                        emit-value
                        map-options
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-auto q-pb-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove sort key"
                        @click="removeSortKey(entry, si)"
                      />
                    </div>
                  </div>
                  <q-btn
                    flat
                    no-caps
                    icon="add"
                    label="Add sort key"
                    padding="sm md"
                    @click="addSortKey(entry)"
                  />
                  <q-input
                    v-model.number="entry.config.limit_rows"
                    type="number"
                    label="Limit rows after sort (optional top N)"
                    outlined
                    stack-label
                    dark
                    clearable
                    :min="1"
                    class="schema-field"
                  />
                </template>

                <!-- Rank -->
                <template v-else-if="entry.step === 'rank'">
                  <div
                    v-for="(rk, ri) in entry.config.ranks"
                    :key="`rank-${ri}`"
                    class="column q-gutter-md q-mb-lg schema-rank-block"
                  >
                    <div class="row q-col-gutter-md items-end">
                      <div class="col-12 col-sm-4">
                        <q-select
                          v-model="rk.column"
                          :options="columnOptions"
                          label="Rank by column"
                          emit-value
                          map-options
                          outlined
                          stack-label
                          dark
                          class="schema-field"
                        />
                      </div>
                      <div class="col-12 col-sm-4">
                        <q-input
                          v-model="rk.output_column"
                          label="Output column name"
                          hint="Leave blank for default e.g. rank_sales"
                          outlined
                          stack-label
                          dark
                          class="schema-field"
                        />
                      </div>
                      <div class="col-12 col-sm-3">
                        <q-select
                          v-model="rk.method"
                          :options="rankMethodOptions"
                          label="Method"
                          emit-value
                          map-options
                          outlined
                          stack-label
                          dark
                          class="schema-field"
                        />
                      </div>
                      <div class="col-auto q-pb-sm">
                        <q-btn
                          flat
                          round
                          icon="remove"
                          color="grey-5"
                          padding="sm"
                          aria-label="Remove rank"
                          @click="removeRank(entry, ri)"
                        />
                      </div>
                    </div>
                    <q-select
                      v-model="rk.partition_by"
                      :options="columnOptions"
                      label="Partition by (optional — rank within groups)"
                      multiple
                      use-chips
                      emit-value
                      map-options
                      outlined
                      stack-label
                      dark
                      clearable
                      class="schema-field"
                    />
                  </div>
                  <q-btn
                    flat
                    no-caps
                    icon="add"
                    label="Add rank column"
                    padding="sm md"
                    @click="addRank(entry)"
                  />
                </template>

                <!-- Derived columns -->
                <template v-else-if="entry.step === 'derived'">
                  <div class="text-body2 text-grey-5 q-mb-sm">
                    Safe expressions only: column names, + − * /, parentheses, string literals.
                    No function calls or imports.
                  </div>
                  <q-select
                    v-model="entry.config.engine"
                    :options="derivedEngineOptions"
                    label="Execution engine"
                    emit-value
                    map-options
                    outlined
                    stack-label
                    dark
                    class="schema-field q-mb-md"
                  />
                  <div
                    v-for="(dc, di) in entry.config.columns"
                    :key="`derived-${di}`"
                    class="row q-col-gutter-md items-start q-mb-md"
                  >
                    <div class="col-12 col-sm-4">
                      <q-input
                        v-model="dc.name"
                        label="New column name"
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-12 col-sm-7">
                      <q-input
                        v-model="dc.expression"
                        label="Expression"
                        type="textarea"
                        autogrow
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      />
                    </div>
                    <div class="col-auto q-pt-sm">
                      <q-btn
                        flat
                        round
                        icon="remove"
                        color="grey-5"
                        padding="sm"
                        aria-label="Remove derived column"
                        @click="removeDerived(entry, di)"
                      />
                    </div>
                  </div>
                  <q-btn
                    flat
                    no-caps
                    icon="add"
                    label="Add derived column"
                    padding="sm md"
                    @click="addDerived(entry)"
                  />
                </template>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <div class="row q-mt-md q-gutter-sm items-center">
        <q-btn
          color="primary"
          label="Apply schema"
          icon="schema"
          :loading="applying"
          unelevated
          @click="handleApply"
        />
        <span class="text-caption text-grey-5">
          Saves UI pipeline + compiled DSL (schema v{{ schemaVersion }})
        </span>
      </div>

      <q-expansion-item
        v-model="payloadExpanded"
        dense
        icon="code"
        label="Backend payload preview"
        caption="compiled execution ops sent with formData"
        class="schema-payload-expansion q-mt-md"
      >
        <q-card
          flat
          dark
          class="q-pa-sm bg-grey-10"
        >
          <pre class="schema-payload-json">{{ backendPayloadPreview }}</pre>
        </q-card>
      </q-expansion-item>

      <div
        v-if="nodeItem?.response_data?.html_table"
        class="table-container q-mt-md"
      >
        <div v-html="sanitizedTable" />
      </div>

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
              <q-item-label class="text-weight-bold">Result preview</q-item-label>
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
          name="view_column"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply the schema to save configuration; run the workflow to preview transformed data.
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
import {
  SCHEMA_VERSION,
  defaultPipeline,
  mergePipelineFromSaved,
  prunePipelineForColumns,
  sortPipelineForDisplay,
  validatePipeline,
  buildBackendPayload,
} from './schemaEditorPipeline';

defineOptions({ name: 'SchemaEditorNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const payloadExpanded = ref(false);
const schemaVersion = SCHEMA_VERSION;

const derivedEngineOptions = [
  { label: 'Safe eval (recommended)', value: 'safe_eval' },
  { label: 'NumPy expressions', value: 'numpy' },
  { label: 'Pandas eval', value: 'pandas_eval' },
];

const stepLabels = {
  rename: 'Rename columns',
  reorder: 'Reorder columns',
  drop: 'Drop columns',
  duplicate: 'Duplicate columns',
  dtypes: 'Change data types',
  sort: 'Sort rows',
  rank: 'Rank values',
  derived: 'Derived columns (expressions)',
};

const dtypeTargetOptions = [
  { label: 'String / text', value: 'string' },
  { label: 'Integer', value: 'int' },
  { label: 'Float / decimal', value: 'float' },
  { label: 'Boolean', value: 'bool' },
  { label: 'Datetime', value: 'datetime' },
  { label: 'Date', value: 'date' },
  { label: 'Categorical', value: 'categorical' },
  { label: 'JSON / object', value: 'json' },
  { label: 'List / array', value: 'list' },
];

const invalidConversionOptions = [
  { label: 'Set to null', value: 'null' },
  { label: 'Keep original value', value: 'keep' },
  { label: 'Mark row as error', value: 'error_row' },
];

const caseOptions = [
  { label: 'No change', value: 'none' },
  { label: 'Lowercase', value: 'lower' },
  { label: 'Uppercase', value: 'upper' },
];

const sortDirectionOptions = [
  { label: 'Ascending', value: true },
  { label: 'Descending', value: false },
];

const rankMethodOptions = [
  { label: 'Dense (no gaps within ties)', value: 'dense' },
  { label: 'Min (tie gets lowest rank)', value: 'min' },
  { label: 'Max (tie gets highest rank)', value: 'max' },
  { label: 'Average (tie gets mean rank)', value: 'average' },
  { label: 'First (competition ranking)', value: 'first' },
];

const pipeline = ref(defaultPipeline());

const displayPipeline = computed(() => sortPipelineForDisplay(pipeline.value));

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const backendPayloadPreview = computed(() => {
  if (!nodeItem.value?.id) return '{}';
  try {
    const payload = buildBackendPayload(pipeline.value, nodeItem.value.id);
    return JSON.stringify(payload, null, 2);
  } catch {
    return '{}';
  }
});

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
    const saved = item?.formData?.schema_pipeline;
    const merged = Array.isArray(saved) ? mergePipelineFromSaved(saved) : defaultPipeline();
    pipeline.value = prunePipelineForColumns(merged, availableColumns.value);
  },
  { immediate: true },
);

watch(availableColumns, (cols) => {
  pipeline.value = prunePipelineForColumns(pipeline.value, cols);
});

function resetColumnOrder(entry) {
  entry.config.column_order = [...availableColumns.value];
}

function moveColumn(entry, index, delta) {
  const order = entry.config.column_order;
  const next = index + delta;
  if (next < 0 || next >= order.length) return;
  const copy = [...order];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  entry.config.column_order = copy;
}

function addRename(entry) {
  entry.config.renames.push({
    from: availableColumns.value[0] ?? null,
    to: '',
  });
}

function removeRename(entry, index) {
  entry.config.renames.splice(index, 1);
}

function addDuplicate(entry) {
  const col = availableColumns.value[0] ?? null;
  entry.config.duplicates.push({
    column: col,
    new_name: col ? `${col}_copy` : '',
  });
}

function removeDuplicate(entry, index) {
  entry.config.duplicates.splice(index, 1);
}

function addDtypeOverride(entry) {
  entry.config.overrides.push({
    column: availableColumns.value[0] ?? null,
    target_type: 'string',
  });
}

function removeDtypeOverride(entry, index) {
  entry.config.overrides.splice(index, 1);
}

function addSortKey(entry) {
  entry.config.sort_keys.push({
    column: availableColumns.value[0] ?? null,
    ascending: true,
  });
}

function removeSortKey(entry, index) {
  entry.config.sort_keys.splice(index, 1);
}

function addRank(entry) {
  const col = availableColumns.value[0] ?? null;
  entry.config.ranks.push({
    column: col,
    output_column: col ? `rank_${col}` : '',
    method: 'dense',
    partition_by: [],
  });
}

function removeRank(entry, index) {
  entry.config.ranks.splice(index, 1);
}

function addDerived(entry) {
  entry.config.columns.push({ name: '', expression: '' });
}

function removeDerived(entry, index) {
  entry.config.columns.splice(index, 1);
}

async function handleApply() {
  const err = validatePipeline(pipeline.value);
  if (err) {
    $q.notify({ type: 'warning', message: err });
    return;
  }

  const enabledCount = pipeline.value.filter((s) => s.enabled).length;
  if (enabledCount === 0) {
    $q.notify({ type: 'warning', message: 'Enable at least one schema step before applying.' });
    return;
  }

  applying.value = true;
  try {
    const payload = buildBackendPayload(pipeline.value, nodeItem.value.id);
    nodeItem.value.formData = payload;
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Schema configuration saved (UI + compiled DSL)' });
  } catch (e) {
    $q.notify({ type: 'negative', message: 'Failed to save schema configuration' });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.schema-editor-container {
  min-height: 0;
}

.schema-editor-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.schema-pipeline-scroll {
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

.schema-step-card {
  background: rgba(15, 23, 42, 0.58);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.2)) !important;
}

.schema-step-card__section {
  padding: 16px 18px;
}

.schema-step-card__title {
  line-height: 1.35;
}

.schema-step-card__header {
  gap: 8px;
}

.schema-field :deep(.q-field__control) {
  background: rgba(2, 6, 23, 0.35);
}

.schema-field :deep(.q-field--outlined .q-field__control:before) {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.2));
}

.schema-field :deep(.q-field__native),
.schema-field :deep(.q-field__input) {
  color: var(--enp-text, #e2e8f0);
}

.schema-check :deep(.q-checkbox__label) {
  color: var(--enp-text, #e2e8f0);
}

.schema-code {
  font-family: ui-monospace, monospace;
  font-size: 0.9em;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(15, 23, 42, 0.8);
  color: #7dd3fc;
}

.schema-reorder-list {
  max-height: 280px;
  overflow-y: auto;
}

.schema-rank-block {
  padding-bottom: 8px;
  border-bottom: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.12));
}

.schema-pipeline-intro {
  line-height: 1.5;
}

.schema-payload-expansion {
  border-radius: var(--enp-radius-sm, 10px);
}

.schema-payload-json {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  max-height: 280px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  color: #cbd5e1;
}
</style>

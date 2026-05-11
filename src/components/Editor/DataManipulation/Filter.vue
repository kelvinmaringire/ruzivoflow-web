<template>
  <div class="editor-node-panel filter-node-container">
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
        Connect this node to a data source (Read JSON, Read CSV, Read Excel, or another
        table node) to choose a column and filter condition.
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
          <span class="text-subtitle2 text-weight-medium">Data you are filtering</span>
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
            Run the connected upstream node to load its table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="column q-gutter-sm q-mb-sm">
        <div class="row items-end q-col-gutter-sm">
          <div class="col-12 col-sm-4">
            <q-select
              v-model="filterColumn"
              :options="columnOptions"
              label="Column"
              emit-value
              map-options
              dense
              filled
              dark
              placeholder="Choose column"
            >
              <template #prepend>
                <q-icon name="view_column" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-4">
            <q-select
              v-model="filterOperator"
              :options="operatorOptions"
              label="Condition"
              emit-value
              map-options
              dense
              filled
              dark
            >
              <template #prepend>
                <q-icon name="filter_alt" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model="filterValue"
              label="Value"
              dense
              filled
              dark
              clearable
              :hint="valueHint"
              @keyup.enter="handleApply"
            >
              <template #prepend>
                <q-icon name="edit" />
              </template>
            </q-input>
          </div>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply"
            icon="check_circle"
            :disable="!canApply"
            dense
            unelevated
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <template v-if="nodeItem?.response_data?.html_table">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs q-mt-md">
          <q-icon
            name="filter_alt"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Filtered result</span>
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
                Filtered dataset statistics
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
              <q-item-label caption>Column Names</q-item-label>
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
          name="filter_list"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply a filter to preview matching rows here.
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

defineOptions({ name: 'FilterNodePanel' });

const OPERATOR_OPTIONS = [
  { label: 'Equals', value: 'eq' },
  { label: 'Not equals', value: 'ne' },
  { label: 'Greater than', value: 'gt' },
  { label: 'Less than', value: 'lt' },
  { label: 'Contains text', value: 'contains' },
  { label: 'Starts with', value: 'starts_with' },
  { label: 'Ends with', value: 'ends_with' },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const filterColumn = ref(null);
const filterOperator = ref('eq');
const filterValue = ref('');
const applying = ref(false);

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

const operatorOptions = OPERATOR_OPTIONS;

const valueHint = computed(() => {
  if (['gt', 'lt'].includes(filterOperator.value)) {
    return 'Numeric comparison when possible; otherwise compared as text.';
  }
  return undefined;
});

const sanitizedTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

const canApply = computed(() => Boolean(filterColumn.value));

function normalizeOperator(raw) {
  if (!raw || typeof raw !== 'string') return 'eq';
  const allowed = new Set(OPERATOR_OPTIONS.map((o) => o.value));
  return allowed.has(raw) ? raw : 'eq';
}

watch(
  () => ({
    col: nodeItem.value?.formData?.filter_column,
    op: nodeItem.value?.formData?.filter_operator,
    val: nodeItem.value?.formData?.filter_value,
    cols: availableColumns.value,
  }),
  ({
    col, op, val, cols,
  }) => {
    if (col && typeof col === 'string' && cols.includes(col)) {
      filterColumn.value = col;
    }
    if (op != null) {
      filterOperator.value = normalizeOperator(op);
    }
    if (val != null && val !== undefined) {
      filterValue.value = String(val);
    }
  },
  { immediate: true },
);

watch(availableColumns, (cols) => {
  if (filterColumn.value && !cols.includes(filterColumn.value)) {
    filterColumn.value = null;
  }
});

async function handleApply() {
  if (!filterColumn.value) {
    $q.notify({ type: 'warning', message: 'Select a column to filter on' });
    return;
  }

  if (['gt', 'lt'].includes(filterOperator.value) && filterValue.value.trim() === '') {
    $q.notify({ type: 'warning', message: 'Enter a value for greater than / less than' });
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      filter_column: filterColumn.value,
      filter_operator: filterOperator.value,
      filter_value: filterValue.value ?? '',
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    console.log(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Filter applied successfully' });
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Failed to apply filter' });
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
</style>

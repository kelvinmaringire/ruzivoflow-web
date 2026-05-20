<template>
  <div class="editor-node-panel flatten-node-container">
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
        Connect this node to a table that already ran (Read JSON / CSV / Excel, Get API, or
        another node with a preview). Then choose which column holds lists of records to
        flatten into rows.
      </div>
    </div>

    <template v-else>
      <q-banner dense rounded class="flatten-node-banner q-mb-md">
        <template #avatar>
          <q-icon name="layers" color="primary" />
        </template>
        <div class="text-body2">
          Each parent row is repeated for every element in the selected list column(s).
          Nested object fields become columns (for example
          <code>odds</code>, <code>team</code>, <code>bet_id</code> alongside
          <code>id</code> and <code>date</code>).
        </div>
      </q-banner>

      <!-- Upstream -->
      <div class="upstream-preview q-mb-md">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon name="table_chart" size="sm" class="q-mr-xs" />
          <span class="text-subtitle2 text-weight-medium">Upstream table</span>
        </div>
        <div v-if="hasUpstreamTable" class="table-container">
          <div v-html="sanitizedUpstreamTable" />
        </div>
        <div v-else class="editor-node-placeholder upstream-preview__empty">
          <q-icon name="hourglass_empty" size="2em" class="q-mb-sm" />
          <div class="text-body2">
            Run the connected upstream node to load its preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <!-- Controls -->
      <div class="row items-end q-col-gutter-sm q-mb-sm">
        <div class="col">
          <q-select
            v-model="nestedColumns"
            :options="columnOptions"
            label="Columns to flatten (list / JSON array cells)"
            multiple
            use-chips
            emit-value
            map-options
            dense
            filled
            dark
            hint="Cells must be JSON arrays of objects (nested rows), not scalars."
          >
            <template #prepend>
              <q-icon name="unfold_more" />
            </template>
            <template #append>
              <q-btn flat dense size="sm" label="Clear" @click="nestedColumns = []" />
            </template>
          </q-select>
        </div>
        <div class="col-auto">
          <q-btn
            color="primary"
            label="Apply flatten"
            icon="check_circle"
            :disable="!canApply"
            dense
            unelevated
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <q-expansion-item
        v-model="payloadExpanded"
        dense
        icon="code"
        label="Payload sent to the API"
        caption="formData on PUT …/form_data/"
        class="flatten-payload-expansion q-mb-md"
      >
        <q-card flat bordered dark class="q-pa-sm">
          <pre class="flatten-payload-pre">{{ payloadPreviewText }}</pre>
        </q-card>
      </q-expansion-item>

      <!-- Result -->
      <template v-if="nodeItem?.response_data?.html_table">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs q-mt-md">
          <q-icon name="table_rows" size="sm" class="q-mr-xs" />
          <span class="text-subtitle2 text-weight-medium">Flattened dataframe</span>
        </div>
        <div class="table-container q-mt-xs">
          <div v-html="sanitizedResultTable" />
        </div>
      </template>

      <div
        v-if="nodeItem?.response_data?.stats"
        class="stats-container q-mt-sm"
      >
        <q-list dense bordered separator dark>
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Flattened dataset statistics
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
        <q-icon name="view_stream" size="2.5em" class="q-mb-sm" />
        <div class="text-body2">
          Apply flatten to preview the exploded table here (backend returns
          <code>response_data.html_table</code> and <code>stats</code>).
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

defineOptions({ name: 'FlattenNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const nestedColumns = ref([]);
const applying = ref(false);
const payloadExpanded = ref(false);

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

const sanitizedResultTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

const canApply = computed(() => nestedColumns.value.length > 0);

/** Shrink huge HTML in the read-only payload preview. */
function summarizeForPreview(obj) {
  if (obj == null || typeof obj !== 'object') return obj;
  const out = { ...obj };
  if (typeof out.html_table === 'string' && out.html_table.length > 120) {
    out.html_table = `[HTML string, ${out.html_table.length} characters — omitted in preview]`;
  }
  return out;
}

const formPayload = computed(() => {
  if (!nodeItem.value) return {};
  return {
    node_item_id: nodeItem.value.id,
    nested_columns: [...nestedColumns.value],
    input_data: summarizeForPreview(sourceNodeItem.value?.response_data || {}),
  };
});

const payloadPreviewText = computed(() => JSON.stringify(formPayload.value, null, 2));

watch(
  () => nodeItem.value?.formData?.nested_columns,
  (cols) => {
    if (Array.isArray(cols) && cols.length > 0) {
      nestedColumns.value = cols.filter((c) => availableColumns.value.includes(c));
    }
  },
  { immediate: true },
);

watch(availableColumns, (cols) => {
  nestedColumns.value = nestedColumns.value.filter((c) => cols.includes(c));
});

async function handleApply() {
  if (!nodeItem.value || nestedColumns.value.length === 0) {
    $q.notify({ type: 'warning', message: 'Select at least one column to flatten' });
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      nested_columns: [...nestedColumns.value],
      input_data: sourceNodeItem.value?.response_data || {},
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Flatten applied successfully' });
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to apply flatten' });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.flatten-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.flatten-node-banner :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.flatten-payload-expansion {
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: hidden;
}

.flatten-payload-pre {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: min(280px, 40vh);
  overflow: auto;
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
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}
</style>

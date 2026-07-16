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
      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="layers"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Each parent row is repeated for every element in the selected list column(s).
          Nested object fields become columns (for example
          <code>odds</code>, <code>team</code>, <code>bet_id</code> alongside
          <code>id</code> and <code>date</code>).
        </p>
      </div>

      <!-- Upstream -->
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Upstream table"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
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
      <div class="flatten-controls q-mb-sm">
        <div class="row items-center q-col-gutter-sm">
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
              hide-bottom-space
            >
              <template #prepend>
                <q-icon name="unfold_more" />
              </template>
              <template #append>
                <q-btn flat dense size="sm" label="Clear" @click="nestedColumns = []" />
              </template>
            </q-select>
          </div>
          <div class="col-auto flatten-controls__action">
            <q-btn
              class="flatten-controls__apply"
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
        <div class="flatten-controls__hint text-caption q-mt-xs">
          Cells must be JSON arrays of objects (nested rows), not scalars.
        </div>
      </div>

      <!-- Result -->
      <div class="upstream-preview q-mt-md">
        <PlotlyTablePreview
          v-if="hasResultTable"
          title="Flattened dataframe"
          :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon name="view_stream" size="2.5em" class="q-mb-sm" />
          <div class="text-body2">
            Apply flatten to preview the exploded table here (backend returns
            <code>response_data.html_table</code> and <code>stats</code>).
          </div>
        </div>
        <div
          v-if="resultStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ resultStatsSummary }}
        </div>
      </div>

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

defineOptions({ name: 'FlattenNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const nestedColumns = ref([]);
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
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const resultStatsSummary = computed(() => {
  const stats = nodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const canApply = computed(() => nestedColumns.value.length > 0);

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
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply flatten',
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
    nestedColumns.value = [];
  },
  buildFormPayload: () => ({
    node_item_id: nodeItem.value.id,
    nested_columns: [],
    input_data: sourceNodeItem.value?.response_data || {},
  }),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.flatten-controls__action {
  display: flex;
  align-items: center;
}

.flatten-controls__apply {
  min-height: 40px;
}

.flatten-controls__hint {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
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

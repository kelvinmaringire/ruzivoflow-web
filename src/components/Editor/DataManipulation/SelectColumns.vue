<template>
  <div class="select-columns-container">
    <!-- Not connected state -->
    <div
      v-if="!hasUpstreamData"
      class="text-center q-pa-xl text-grey-5"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a data source (Read JSON, Read CSV, or Read Excel) to select columns.
      </div>
    </div>

    <!-- Connected state: Column selection + Apply -->
    <template v-else>
      <div class="row items-center q-gutter-sm q-mb-sm">
        <q-select
          v-model="selectedColumns"
          :options="columnOptions"
          label="Select columns"
          multiple
          use-chips
          emit-value
          map-options
          dense
          filled
          dark
          class="col"
          placeholder="Choose columns to keep"
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
          <template #append>
            <q-btn
              flat
              dense
              size="sm"
              label="Select All"
              @click="selectAll"
            />
            <q-btn
              flat
              dense
              size="sm"
              label="Clear"
              @click="selectedColumns = []"
            />
          </template>
        </q-select>

        <q-btn
          color="primary"
          label="Apply"
          icon="check_circle"
          :disable="selectedColumns.length === 0"
          @click="handleApply"
          dense
          unelevated
          :loading="applying"
        />
      </div>

      <!-- Data Table (after Apply) -->
      <div
        v-if="nodeItem?.response_data?.html_table"
        class="table-container q-mt-sm"
      >
        <div v-html="sanitizedTable" />
      </div>

      <!-- Statistics (after Apply) -->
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
              <q-item-label class="text-weight-bold">Dataset Statistics</q-item-label>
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
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const selectedColumns = ref([]);
const applying = ref(false);

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

// Incoming connection: targetId === Select Columns html_id
const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

// Upstream node (source of the connection)
const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

// Available columns from upstream
const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

// QSelect options: { label, value }
const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

// Sanitize the HTML table to prevent XSS attacks
const sanitizedTable = computed(() => {
  if (!nodeItem.value?.response_data?.html_table) return '';
  return DOMPurify.sanitize(nodeItem.value.response_data.html_table);
});

function selectAll() {
  selectedColumns.value = [...availableColumns.value];
}

// Pre-populate selectedColumns from formData when available
watch(
  () => nodeItem.value?.formData?.selected_columns,
  (cols) => {
    if (Array.isArray(cols) && cols.length > 0) {
      selectedColumns.value = [...cols];
    }
  },
  { immediate: true },
);

async function handleApply() {
  if (selectedColumns.value.length === 0) {
    $q.notify({ type: 'warning', message: 'Select at least one column' });
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      selected_columns: [...selectedColumns.value],
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Columns applied successfully' });
  } catch (error) {
    $q.notify({ type: 'negative', message: 'Failed to apply column selection' });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped>
.select-columns-container {
  padding: 8px;
}

.table-container {
  overflow-x: auto;
  max-width: 100%;
  margin-top: 8px;
  background-color: #273238;
  color: white;
  border-radius: 4px;
}

.table-container :deep(table) {
  width: 100%;
  border-collapse: collapse;
  background-color: #273238;
  color: white;
}

.table-container :deep(th),
.table-container :deep(td) {
  padding: 8px 12px;
  border: 1px solid #465a65;
}

.table-container :deep(thead) {
  background-color: #36474f;
  color: white;
}

.table-container :deep(tr:nth-child(even)) {
  background-color: #2e3a41;
}

.stats-container {
  margin-top: 8px;
}
</style>

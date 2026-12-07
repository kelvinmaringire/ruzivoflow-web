<template>
  <div class="editor-node-panel read-sql-node-container">
    <!-- Connection Section -->
    <div class="read-sql-expansion q-mb-sm">
      <div
        class="read-sql-expansion__header"
        role="button"
        tabindex="0"
        @click="expandedSections.connection = !expandedSections.connection"
        @keyup.enter="expandedSections.connection = !expandedSections.connection"
      >
        <q-icon name="dns" size="20px" />
        <span class="read-sql-expansion__label">Connection</span>
        <q-space />
        <q-icon :name="expandedSections.connection ? 'expand_less' : 'expand_more'" />
      </div>

      <q-card
        v-show="expandedSections.connection"
        flat
        bordered
        class="read-sql-subcard"
      >
        <q-card-section class="read-sql-subcard__body">
          <q-select
            v-model="formData.db_type"
            :options="dbTypes"
            :option-label="(opt) => dbTypeLabels[opt]"
            label="Database Type"
            dense
            filled
            hide-bottom-space
            class="read-sql-compact-field q-mb-sm"
          />
          <div class="row q-col-gutter-sm q-mb-sm">
            <div class="col-8">
              <q-input
                v-model="formData.host"
                label="Host"
                filled
                dense
                hide-bottom-space
                class="read-sql-compact-field"
                placeholder="localhost, an IP, host:port, or https://host/"
                :rules="[val => !!val || 'Host is required']"
              />
            </div>
            <div class="col-4">
              <q-input
                v-model.number="formData.port"
                label="Port"
                type="number"
                filled
                dense
                hide-bottom-space
                class="read-sql-compact-field"
                :placeholder="String(defaultPort)"
              />
            </div>
          </div>
          <q-input
            v-model="formData.database"
            label="Database"
            filled
            dense
            hide-bottom-space
            class="read-sql-compact-field q-mb-sm"
            :rules="[val => !!val || 'Database is required']"
          />
          <q-input
            v-model="formData.username"
            label="Username"
            filled
            dense
            hide-bottom-space
            class="read-sql-compact-field q-mb-sm"
            :rules="[val => !!val || 'Username is required']"
          />
          <q-input
            v-model="formData.password"
            label="Password"
            :type="isPwd ? 'password' : 'text'"
            filled
            dense
            hide-bottom-space
            class="read-sql-compact-field"
          >
            <template #append>
              <q-icon
                :name="isPwd ? 'visibility_off' : 'visibility'"
                class="cursor-pointer"
                @click="isPwd = !isPwd"
              />
            </template>
          </q-input>

          <div class="row items-center q-mt-sm">
            <q-btn
              :color="connectionStatus === 'connected' ? 'positive' : 'primary'"
              :icon="connectionStatus === 'connected' ? 'check_circle' : 'power'"
              :label="connectionStatus === 'connected' ? 'Connected' : 'Connect'"
              :loading="tablesLoading"
              :disable="!hasConnectionBasics"
              @click="loadTables"
              dense
              unelevated
            />
            <q-space />
            <div
              v-if="connectionStatus === 'connected'"
              class="read-sql-status read-sql-status--ok"
            >
              {{ loadedTables.length }} table(s) found
            </div>
            <div
              v-else-if="connectionStatus === 'error'"
              class="read-sql-status read-sql-status--error"
            >
              <q-icon name="error" size="16px" />
              {{ connectionError }}
            </div>
          </div>
        </q-card-section>
      </q-card>
    </div>

    <!-- SQL Query Section -->
    <div class="read-sql-query-section q-mb-sm">
      <div class="read-sql-query-section__label">SQL Query</div>

      <q-select
        :model-value="formData.table"
        :options="tableOptions"
        label="Select a table"
        filled
        dense
        clearable
        hide-bottom-space
        emit-value
        map-options
        class="read-sql-compact-field q-mb-sm"
        :hint="!loadedTables.length ? 'Click Connect above to load available tables.' : undefined"
        placeholder="No table selected"
        @update:model-value="onSelectTable"
      />

      <div
        v-if="formData.table && selectedTableColumns.length"
        class="read-sql-columns q-mb-sm"
      >
        <q-chip
          v-for="col in selectedTableColumns"
          :key="col.name"
          dense
          size="sm"
          class="read-sql-columns__chip"
        >
          {{ col.name }}<span class="read-sql-columns__type">: {{ col.type }}</span>
        </q-chip>
      </div>

      <div class="read-sql-query-section__divider">— or write a custom query —</div>

      <q-input
        v-model="formData.query"
        label="SQL Query"
        type="textarea"
        autogrow
        filled
        dense
        hide-bottom-space
        class="read-sql-compact-field read-sql-query-field"
        placeholder="SELECT * FROM customers"
      />
    </div>

    <div class="row items-center q-mb-sm">
      <q-space />
      <q-btn
        color="positive"
        label="Apply SQL"
        icon="send"
        :disable="!canApply"
        :loading="applying"
        @click="handleApply"
        dense
        unelevated
      />
    </div>

    <q-banner
      v-if="pipelineError"
      dense
      class="bg-negative text-white q-mb-sm"
    >
      {{ pipelineError }}
    </q-banner>

    <!-- Statistics (Compact) -->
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
            <q-item-label>{{ nodeItem?.response_data?.stats?.rows }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Columns</q-item-label>
            <q-item-label>{{ nodeItem?.response_data?.stats?.columns }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="nodeItem?.response_data?.stats?.column_names?.length">
          <q-item-section>
            <q-item-label caption>Column Names</q-item-label>
            <q-item-label class="text-caption">
              {{ nodeItem.response_data.stats.column_names.join(', ') }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </div>

    <!-- Preview table (data rows) — shown below Dataset Statistics -->
    <PlotlyTablePreview
      ref="tablePreviewRef"
      class="q-mt-sm"
      :response-data="nodeItem?.response_data"
      :loading="previewRefreshing || applying"
      show-row-toggle
      v-model:preview-max-rows="previewMaxRows"
      :toggle-disabled="previewRefreshing || applying"
    />

    <div
      v-if="!hasTablePreview && !nodeItem?.response_data?.stats && !pipelineError"
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon
        name="table_rows"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Fill in the connection details, pick a table or write a query, then apply to load a preview.
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, watch,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
  hasTablePreviewData,
} from '../PlotlyTable/plotlyTable';
import { fetchReadSqlTables } from './utils/readSqlApi';

defineOptions({ name: 'ReadSqlNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const dbTypes = ['postgresql', 'mysql'];
const dbTypeLabels = {
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
};
const defaultPorts = {
  postgresql: 5432,
  mysql: 3306,
};

const isPwd = ref(true);
const applying = ref(false);
const previewRefreshing = ref(false);
const previewMaxRows = ref(5);
const tablePreviewRef = ref(null);
const tablesLoading = ref(false);
const loadedTables = ref([]);
const connectionStatus = ref('idle');
const connectionError = ref('');
let skipPreviewRefresh = false;

const expandedSections = ref({
  connection: true,
});

function defaultFormData() {
  return {
    db_type: 'postgresql',
    host: '',
    port: defaultPorts.postgresql,
    database: '',
    username: '',
    password: '',
    table: '',
    query: '',
  };
}

const formData = ref(defaultFormData());

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const hasTablePreview = computed(() => hasTablePreviewData(nodeItem.value?.response_data));

const defaultPort = computed(() => defaultPorts[formData.value.db_type] || 5432);

const hasConnectionBasics = computed(() => (
  !!formData.value.host && !!formData.value.database && !!formData.value.username
));

const tableOptions = computed(() => {
  const names = loadedTables.value.map((t) => t.name);
  if (formData.value.table && !names.includes(formData.value.table)) {
    return [formData.value.table, ...names];
  }
  return names;
});

const selectedTableColumns = computed(() => {
  const match = loadedTables.value.find((t) => t.name === formData.value.table);
  return match?.columns || [];
});

const pipelineError = computed(() => {
  const data = nodeItem.value?.response_data;
  if (!data || data.pipeline_status !== 'error') return '';
  return data.error || data.message || 'The SQL query failed.';
});

const canApply = computed(() => (
  !applying.value
  && hasConnectionBasics.value
  && (!!formData.value.query || !!formData.value.table)
));

function onSelectTable(value) {
  formData.value.table = value || '';
  if (value) {
    formData.value.query = '';
  }
}

watch(() => formData.value.query, (value) => {
  if (value && formData.value.table) {
    formData.value.table = '';
  }
});

// Auto-fill Port with the new dialect's default, but only when it still
// holds the previous dialect's default (or is empty) — leave a
// user-customized port alone.
watch(() => formData.value.db_type, (newType, oldType) => {
  if (!oldType) return;
  const oldDefault = defaultPorts[oldType];
  const newDefault = defaultPorts[newType];
  if (!formData.value.port || formData.value.port === oldDefault) {
    formData.value.port = newDefault;
  }
});

// Editing any connection field after a successful/failed Connect invalidates
// that result — reset to idle so the button doesn't keep showing a stale
// "Connected" state for details that have since changed.
watch(
  () => [
    formData.value.db_type,
    formData.value.host,
    formData.value.port,
    formData.value.database,
    formData.value.username,
    formData.value.password,
  ],
  () => {
    if (connectionStatus.value === 'idle') return;
    connectionStatus.value = 'idle';
    connectionError.value = '';
  },
);

async function loadTables() {
  if (!hasConnectionBasics.value) return;
  tablesLoading.value = true;
  try {
    loadedTables.value = await fetchReadSqlTables({
      nodeItemId: props.nodeItemId,
      connection: {
        db_type: formData.value.db_type,
        host: formData.value.host,
        port: formData.value.port || defaultPort.value,
        database: formData.value.database,
        username: formData.value.username,
        password: formData.value.password,
      },
    });
    connectionStatus.value = 'connected';
    connectionError.value = '';
    if (!loadedTables.value.length) {
      $q.notify({ type: 'info', message: 'Connected, but no tables were found in this database.' });
    } else {
      $q.notify({ type: 'positive', message: `Connected — ${loadedTables.value.length} table(s) found` });
    }
  } catch (err) {
    connectionStatus.value = 'error';
    connectionError.value = err.message || 'Failed to connect';
    $q.notify({ type: 'negative', message: connectionError.value });
  } finally {
    tablesLoading.value = false;
  }
}

function syncFormDataFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  formData.value.db_type = fd.db_type || 'postgresql';
  formData.value.host = fd.host || '';
  formData.value.port = fd.port ?? defaultPorts[formData.value.db_type];
  formData.value.database = fd.database || '';
  formData.value.username = fd.username || '';
  formData.value.password = fd.password || '';
  formData.value.table = fd.table || '';
  formData.value.query = fd.query || '';

  const previewRows = readPreviewMaxRowsFromFormData(fd);
  if (previewRows == null) return;
  skipPreviewRefresh = true;
  previewMaxRows.value = previewRows;
  skipPreviewRefresh = false;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFormDataFromNode(fd),
  { immediate: true },
);

async function renderTablePreview() {
  if (tablePreviewRef.value?.hasPlotlyTable) {
    await tablePreviewRef.value.renderPlot();
  }
}

function buildFormPayload() {
  return {
    node_item_id: props.nodeItemId,
    db_type: formData.value.db_type,
    host: formData.value.host,
    port: formData.value.port || null,
    database: formData.value.database,
    username: formData.value.username,
    password: formData.value.password,
    table: formData.value.table,
    query: formData.value.query,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };
}

async function refreshPreview() {
  if (!nodeItem.value || !canApply.value) return;

  previewRefreshing.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to refresh table preview' });
  } finally {
    previewRefreshing.value = false;
  }
}

watch(previewMaxRows, async () => {
  if (skipPreviewRefresh) return;
  if (!canApply.value || !nodeItem.value?.response_data) return;
  await refreshPreview();
});

async function handleApply() {
  applying.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
    if (nodeItem.value?.response_data?.pipeline_status === 'error') {
      $q.notify({ type: 'negative', message: pipelineError.value });
    } else {
      $q.notify({ type: 'positive', message: 'SQL applied successfully' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to apply SQL' });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    formData.value = defaultFormData();
    loadedTables.value = [];
    connectionStatus.value = 'idle';
    connectionError.value = '';
    previewMaxRows.value = 5;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

// Connection card: distinct accent-tinted surface. Collapse is a plain
// v-show toggle (not q-expansion-item) so visibility never depends on
// Quasar's internal slide-transition height/overflow measurement.
.read-sql-expansion__header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: $enp-deep-38;
  color: var(--enp-text);
  cursor: pointer;
  user-select: none;
  margin-bottom: 6px;

  &:hover {
    background: var(--enp-accent-soft);
  }
}

.read-sql-expansion__label {
  font-weight: 600;
}

.read-sql-subcard {
  background: linear-gradient(
    160deg,
    rgba(56, 189, 248, 0.1) 0%,
    rgba(15, 23, 42, 0.55) 100%
  ) !important;
  border: 1px solid rgba(56, 189, 248, 0.28) !important;
}

.read-sql-subcard__body {
  padding: 12px 12px 14px;
}

.read-sql-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
}

.read-sql-status--ok {
  color: #6ee7b7;
}

.read-sql-status--error {
  color: #fca5a5;
}

.read-sql-query-section {
  padding: 10px 12px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: rgba(2, 6, 23, 0.28);
}

.read-sql-query-section__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--enp-text-muted);
  margin-bottom: 8px;
}

.read-sql-query-section__divider {
  font-size: 11px;
  color: var(--enp-text-muted);
  text-align: center;
  margin: 4px 0 8px;
}

.read-sql-columns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.read-sql-columns__chip {
  background: $enp-deep-45 !important;
  border: 1px solid $enp-border-chip;
  color: var(--enp-text) !important;
}

.read-sql-columns__type {
  color: var(--enp-text-muted);
}

// PlotlyTablePreview sets overflow:hidden on its root, which per the flex
// spec drops its automatic minimum size from "size of its content" to 0.
// .editor-node-panel is a flex column, so once this panel's other sections
// (Connection + SQL Query, both taller here than in simpler nodes) push
// total content past the dialog's available height, flexbox squeezes this
// one child toward that 0 minimum instead of letting the panel's own
// overflow-y:auto handle the overflow — collapsing it to ~1-2px even
// though it has real, correctly-shaped data. flex-shrink: 0 keeps it at
// its natural content height so the panel scrolls instead.
:deep(.plotly-table-preview) {
  flex-shrink: 0;
}
</style>

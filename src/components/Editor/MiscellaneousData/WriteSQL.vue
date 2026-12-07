<template>
  <div class="editor-node-panel write-sql-node-container">
    <!-- Upstream summary -->
    <div class="write-sql-upstream q-mb-sm">
      <q-icon
        :name="hasUpstreamData ? 'table_rows' : 'link_off'"
        size="18px"
      />
      <span v-if="hasUpstreamData">
        Writing <strong>{{ upstreamStatsSummary || 'the upstream table' }}</strong>
      </span>
      <span v-else-if="hasUpstreamConnection">
        Run the upstream node first — there is nothing to write yet.
      </span>
      <span v-else>
        Connect an upstream node to this node's left port.
      </span>
    </div>

    <!-- Connection Section -->
    <div class="write-sql-expansion q-mb-sm">
      <div
        class="write-sql-expansion__header"
        role="button"
        tabindex="0"
        @click="expandedSections.connection = !expandedSections.connection"
        @keyup.enter="expandedSections.connection = !expandedSections.connection"
      >
        <q-icon name="dns" size="20px" />
        <span class="write-sql-expansion__label">Connection</span>
        <q-space />
        <q-icon :name="expandedSections.connection ? 'expand_less' : 'expand_more'" />
      </div>

      <q-card
        v-show="expandedSections.connection"
        flat
        bordered
        class="write-sql-subcard"
      >
        <q-card-section class="write-sql-subcard__body">
          <q-select
            v-model="formData.db_type"
            :options="dbTypes"
            :option-label="(opt) => dbTypeLabels[opt]"
            label="Database Type"
            dense
            filled
            hide-bottom-space
            class="write-sql-compact-field q-mb-sm"
          />
          <div class="row q-col-gutter-sm q-mb-sm">
            <div class="col-8">
              <q-input
                v-model="formData.host"
                label="Host"
                filled
                dense
                hide-bottom-space
                class="write-sql-compact-field"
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
                class="write-sql-compact-field"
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
            class="write-sql-compact-field q-mb-sm"
            :rules="[val => !!val || 'Database is required']"
          />
          <q-input
            v-model="formData.username"
            label="Username"
            filled
            dense
            hide-bottom-space
            class="write-sql-compact-field q-mb-sm"
            hint="Needs INSERT, plus CREATE for a new table (or DROP for Replace)."
            :rules="[val => !!val || 'Username is required']"
          />
          <q-input
            v-model="formData.password"
            label="Password"
            :type="isPwd ? 'password' : 'text'"
            filled
            dense
            hide-bottom-space
            class="write-sql-compact-field"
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
              class="write-sql-status write-sql-status--ok"
            >
              {{ loadedTables.length }} table(s) found
            </div>
            <div
              v-else-if="connectionStatus === 'error'"
              class="write-sql-status write-sql-status--error"
            >
              <q-icon name="error" size="16px" />
              {{ connectionError }}
            </div>
          </div>
        </q-card-section>
      </q-card>
    </div>

    <!-- Destination Section -->
    <div class="write-sql-destination-section q-mb-sm">
      <div class="write-sql-destination-section__label">Destination</div>

      <q-select
        :model-value="formData.table"
        :options="tableOptions"
        label="Destination table"
        filled
        dense
        clearable
        hide-bottom-space
        use-input
        new-value-mode="add-unique"
        emit-value
        map-options
        class="write-sql-compact-field q-mb-sm"
        :hint="tableHint"
        placeholder="No table selected"
        @update:model-value="onSelectTable"
        @new-value="onNewTableName"
      />

      <div
        v-if="selectedTableColumns.length"
        class="write-sql-columns q-mb-sm"
      >
        <q-chip
          v-for="col in selectedTableColumns"
          :key="col.name"
          dense
          size="sm"
          class="write-sql-columns__chip"
        >
          {{ col.name }}<span class="write-sql-columns__type">: {{ col.type }}</span>
        </q-chip>
      </div>

      <q-select
        v-model="formData.if_exists"
        :options="ifExistsOptions"
        label="If the table already exists"
        filled
        dense
        hide-bottom-space
        emit-value
        map-options
        class="write-sql-compact-field q-mb-sm"
      />

      <q-banner
        v-if="formData.if_exists === 'replace'"
        dense
        class="write-sql-danger-banner q-mb-sm"
      >
        <template #avatar>
          <q-icon name="warning" />
        </template>
        <strong>Replace</strong> drops
        <strong>{{ formData.table || 'the destination table' }}</strong>
        and recreates it from the upstream columns — every row already in it is lost.
      </q-banner>

      <q-input
        v-model.number="formData.chunksize"
        label="Rows per batch"
        type="number"
        filled
        dense
        clearable
        hide-bottom-space
        class="write-sql-compact-field q-mb-sm"
        hint="Optional. Leave empty to send everything in one batch."
      />

      <q-toggle
        v-model="formData.return_full_table"
        dense
        label="Pass the full destination table downstream"
      />
      <div class="write-sql-toggle-hint">
        {{ returnFullTableHint }}
      </div>
    </div>

    <div class="row items-center q-mb-sm">
      <q-space />
      <q-btn
        :color="formData.if_exists === 'replace' ? 'negative' : 'positive'"
        label="Write to Database"
        icon="cloud_upload"
        :disable="!canWrite"
        :loading="writing"
        @click="handleWrite"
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

    <q-banner
      v-else-if="writeSummary"
      dense
      class="write-sql-success-banner q-mb-sm"
    >
      <template #avatar>
        <q-icon name="check_circle" />
      </template>
      {{ writeSummary }}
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
            <q-item-label class="text-weight-bold">Destination Table</q-item-label>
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
          <q-item-section>
            <q-item-label caption>Rows written</q-item-label>
            <q-item-label>{{ nodeItem?.response_data?.rows_written ?? '—' }}</q-item-label>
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

    <PlotlyTablePreview
      ref="tablePreviewRef"
      class="q-mt-sm"
      :response-data="nodeItem?.response_data"
      :loading="previewRefreshing || writing"
      show-row-toggle
      v-model:preview-max-rows="previewMaxRows"
      :toggle-disabled="previewRefreshing || writing"
    />

    <div
      v-if="!hasTablePreview && !nodeItem?.response_data?.stats && !pipelineError"
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon
        name="cloud_upload"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Fill in the connection details, pick or name a destination table, then write.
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
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
  hasTablePreviewData,
} from '../PlotlyTable/plotlyTable';
import { fetchWriteSqlTables } from './utils/writeSqlApi';

defineOptions({ name: 'WriteSqlNodePanel' });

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
const ifExistsOptions = [
  { label: 'Append — add the rows to it', value: 'append' },
  { label: 'Replace — drop it and start over', value: 'replace' },
  { label: 'Fail — write nothing', value: 'fail' },
];

const isPwd = ref(true);
const writing = ref(false);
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
    if_exists: 'append',
    chunksize: null,
    return_full_table: true,
  };
}

const formData = ref(defaultFormData());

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

const hasUpstreamConnection = computed(() => Boolean(incomingConnection.value?.sourceId));

const hasUpstreamData = computed(
  () => Boolean(sourceNodeItem.value?.response_data?.parquet_file_id),
);

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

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

const tableHint = computed(() => {
  if (!loadedTables.value.length) {
    return 'Click Connect above to list tables, or type a new table name to create one.';
  }
  if (formData.value.table && !loadedTables.value.some((t) => t.name === formData.value.table)) {
    return 'This table does not exist yet — it will be created from the upstream columns.';
  }
  return undefined;
});

const returnFullTableHint = computed(() => (
  formData.value.return_full_table
    ? 'After writing, the whole table is re-read so downstream nodes see it as it now stands.'
    : 'Only the rows just written are passed on — cheaper against a very large table.'
));

const selectedTableColumns = computed(() => {
  const match = loadedTables.value.find((t) => t.name === formData.value.table);
  return match?.columns || [];
});

const pipelineError = computed(() => {
  const data = nodeItem.value?.response_data;
  if (!data || data.pipeline_status !== 'error') return '';
  return data.error || data.message || 'The write failed.';
});

const writeSummary = computed(() => {
  const data = nodeItem.value?.response_data;
  if (!data || data.pipeline_status === 'error') return '';
  return data.message || '';
});

const canWrite = computed(() => (
  !writing.value
  && hasConnectionBasics.value
  && !!formData.value.table
  && hasUpstreamData.value
));

function onSelectTable(value) {
  formData.value.table = value || '';
}

// use-input + new-value-mode lets the destination be a table that doesn't
// exist yet (write_sql creates it), which the read-side picker never needs.
function onNewTableName(value, done) {
  const name = (value || '').trim();
  if (!name) return;
  formData.value.table = name;
  done(name, 'add-unique');
}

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
    loadedTables.value = await fetchWriteSqlTables({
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
      $q.notify({ type: 'info', message: 'Connected — no tables yet; name one and it will be created.' });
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
  formData.value.if_exists = fd.if_exists || 'append';
  formData.value.chunksize = fd.chunksize ?? null;
  formData.value.return_full_table = fd.return_full_table !== false;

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

/**
 * execute_write is opt-in and set ONLY by the Write button: every other save
 * here (config edits, the preview row toggle, Clear) also runs the backend
 * handler, and an append firing on those would duplicate rows in the user's
 * database. See write_sql.py.
 */
function buildFormPayload({ executeWrite = false } = {}) {
  const payload = {
    node_item_id: props.nodeItemId,
    db_type: formData.value.db_type,
    host: formData.value.host,
    port: formData.value.port || null,
    database: formData.value.database,
    username: formData.value.username,
    password: formData.value.password,
    table: formData.value.table,
    if_exists: formData.value.if_exists,
    chunksize: formData.value.chunksize || null,
    return_full_table: formData.value.return_full_table,
    preview_max_rows: normalizePreviewRows(previewMaxRows.value),
  };
  if (executeWrite) {
    payload.execute_write = true;
  }
  return payload;
}

async function refreshPreview() {
  if (!nodeItem.value) return;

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
  if (!nodeItem.value?.response_data) return;
  await refreshPreview();
});

function confirmReplace() {
  return new Promise((resolve) => {
    $q.dialog({
      title: 'Replace the table?',
      message: `This drops "${formData.value.table}" and recreates it from the upstream `
        + 'columns. Every row already in it is lost.',
      cancel: true,
      persistent: true,
      ok: { label: 'Replace', color: 'negative', unelevated: true },
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false));
  });
}

async function handleWrite() {
  if (!canWrite.value) return;
  if (formData.value.if_exists === 'replace' && !(await confirmReplace())) return;

  writing.value = true;
  try {
    nodeItem.value.formData = buildFormPayload({ executeWrite: true });
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
    if (nodeItem.value?.response_data?.pipeline_status === 'error') {
      $q.notify({ type: 'negative', message: pipelineError.value });
    } else {
      $q.notify({
        type: 'positive',
        message: nodeItem.value?.response_data?.message || 'Rows written successfully',
      });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to write to the database',
    });
  } finally {
    writing.value = false;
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
  isBusy: writing,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.write-sql-upstream {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: rgba(2, 6, 23, 0.28);
  color: var(--enp-text-muted);
  font-size: 12px;
}

// Connection card: distinct accent-tinted surface. Collapse is a plain
// v-show toggle (not q-expansion-item) so visibility never depends on
// Quasar's internal slide-transition height/overflow measurement.
.write-sql-expansion__header {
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

.write-sql-expansion__label {
  font-weight: 600;
}

.write-sql-subcard {
  background: linear-gradient(
    160deg,
    rgba(56, 189, 248, 0.1) 0%,
    rgba(15, 23, 42, 0.55) 100%
  ) !important;
  border: 1px solid rgba(56, 189, 248, 0.28) !important;
}

.write-sql-subcard__body {
  padding: 12px 12px 14px;
}

.write-sql-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
}

.write-sql-status--ok {
  color: #6ee7b7;
}

.write-sql-status--error {
  color: #fca5a5;
}

.write-sql-destination-section {
  padding: 10px 12px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: rgba(2, 6, 23, 0.28);
}

.write-sql-destination-section__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--enp-text-muted);
  margin-bottom: 8px;
}

.write-sql-danger-banner {
  background: rgba(220, 38, 38, 0.16);
  border: 1px solid rgba(248, 113, 113, 0.42);
  color: #fecaca;
  font-size: 11px;
}

.write-sql-success-banner {
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(110, 231, 183, 0.38);
  color: #a7f3d0;
  font-size: 12px;
}

.write-sql-toggle-hint {
  font-size: 11px;
  color: var(--enp-text-muted);
  margin-top: 2px;
}

.write-sql-columns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.write-sql-columns__chip {
  background: $enp-deep-45 !important;
  border: 1px solid $enp-border-chip;
  color: var(--enp-text) !important;
}

.write-sql-columns__type {
  color: var(--enp-text-muted);
}

// PlotlyTablePreview sets overflow:hidden on its root, which per the flex
// spec drops its automatic minimum size to 0. This panel is a flex column
// tall enough to trigger that, so pin the preview at its content height and
// let the panel's own overflow-y:auto do the scrolling. Same reason as
// ReadSQL.vue.
:deep(.plotly-table-preview) {
  flex-shrink: 0;
}
</style>

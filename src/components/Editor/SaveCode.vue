<template>
  <q-dialog
    v-model="open"
    :maximized="maximized"
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card
      class="node-info-dialog"
      :class="{ 'node-info-dialog--maximized': maximized }"
    >
      <q-bar class="node-info-dialog__bar">
        <q-space />
        <q-btn
          dense
          flat
          :icon="maximized ? 'filter_none' : 'crop_square'"
          @click="maximized = !maximized"
        >
          <q-tooltip class="bg-white text-primary">
            {{ maximized ? 'Restore down' : 'Maximize' }}
          </q-tooltip>
        </q-btn>
        <q-btn
          dense
          flat
          icon="close"
          v-close-popup
        >
          <q-tooltip class="bg-white text-primary">Close</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section class="node-info-dialog__head">
        <div class="row items-center no-wrap">
          <div class="col min-width-0">
            <div class="node-info-dialog__kicker">Export</div>
            <div class="text-subtitle2 node-info-dialog__title">
              {{ workflowName || 'Save code' }}
            </div>
          </div>
          <q-btn
            v-if="hasPriorExport"
            flat
            no-caps
            color="negative"
            icon="delete"
            label="Delete"
            class="node-info-dialog__clear q-ml-sm"
            :disable="busy"
            :loading="clearing"
            @click="handleClear"
          />
          <q-btn
            v-else
            flat
            no-caps
            color="warning"
            icon="clear_all"
            label="Clear"
            class="node-info-dialog__clear q-ml-sm"
            :disable="busy"
            @click="handleClear"
          />
        </div>
      </q-card-section>

      <q-card-section class="node-info-dialog__body">
        <div class="editor-node-panel">
          <div class="editor-node-intro q-mb-md">
            <q-icon
              name="code"
              color="primary"
              class="editor-node-intro__icon"
            />
            <p class="text-body2 editor-node-intro__text q-mb-none">
              Export
              <strong v-if="workflowName">{{ workflowName }}</strong>
              <span v-else>the current workflow</span>
              as downloadable Python (<code>.py</code>) or Jupyter (<code>.ipynb</code>) code
              generated from the graph topology and node parameters.
            </p>
          </div>

          <div class="column q-gutter-md q-mb-md">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="exportName"
                  label="Export name"
                  dense
                  filled
                  dark
                  clearable
                  :disable="running || loading"
                  hint="Base filename for exported artifacts."
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="exportFormat"
                  :options="EXPORT_FORMAT_OPTIONS"
                  label="Export format"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  :disable="running || loading"
                  hint="Choose Python, notebook, or both."
                />
              </div>
            </div>

            <div class="row items-center justify-between">
              <q-toggle
                v-model="executeExport"
                label="Save downloadable files"
                color="primary"
                dark
                :disable="running || loading"
              />
              <q-btn
                color="primary"
                :label="runButtonLabel"
                icon="play_circle"
                dense
                unelevated
                :disable="!canRun || downloading || loading"
                :loading="running"
                @click="handleRun"
              />
            </div>
          </div>

          <div
            v-if="loading"
            class="text-center q-pa-md text-grey-5"
          >
            <q-spinner color="primary" size="2em" />
            <div class="text-body2 q-mt-sm">Loading saved export…</div>
          </div>

          <q-list
            v-else-if="responseData && responseData.status !== 'empty'"
            dense
            bordered
            separator
            dark
            class="rounded-borders q-mb-md"
          >
            <q-item>
              <q-item-section>
                <q-item-label class="text-weight-bold">
                  Code export summary
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge :color="statusMeta.color">
                  {{ statusMeta.label }}
                </q-badge>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section>
                <q-item-label caption>Workflow</q-item-label>
                <q-item-label>{{ workflowName || '—' }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Export format</q-item-label>
                <q-item-label>{{ exportFormatLabel }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Exported at</q-item-label>
                <q-item-label>{{ exportedAtLabel }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section>
                <q-item-label caption>Nodes</q-item-label>
                <q-item-label>{{ graphStats.nodes }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Edges</q-item-label>
                <q-item-label>{{ graphStats.edges }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Execution steps</q-item-label>
                <q-item-label>{{ executionOrder.length }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section>
                <q-item-label caption>Requirements</q-item-label>
                <q-item-label>{{ requirementsText }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>

          <q-table
            v-if="filesRows.length"
            title="Exported artifacts"
            :rows="filesRows"
            :columns="FILES_COLUMNS"
            row-key="kind"
            dense
            flat
            bordered
            dark
            hide-pagination
            class="save-code-files-table q-mb-md"
            :pagination="{ rowsPerPage: 0 }"
          >
            <template #body-cell-link="cellProps">
              <q-td :props="cellProps">
                <q-btn
                  flat
                  dense
                  no-caps
                  color="primary"
                  icon="download"
                  padding="xs sm"
                  label="Download"
                  :loading="downloadingKind === cellProps.row.kind"
                  :disable="downloading"
                  @click="handleDownload(cellProps.row)"
                />
              </q-td>
            </template>
          </q-table>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { toRef } from 'vue';
import { useSaveCode } from 'src/composables/useSaveCode';

defineOptions({ name: 'SaveCodeDialog' });

const props = defineProps({
  workflowId: {
    type: Number,
    required: true,
  },
  workflowName: {
    type: String,
    default: '',
  },
});

const open = defineModel({ type: Boolean, default: false });

const {
  EXPORT_FORMAT_OPTIONS,
  FILES_COLUMNS,
  maximized,
  exportName,
  exportFormat,
  executeExport,
  running,
  loading,
  clearing,
  downloadingKind,
  responseData,
  canRun,
  downloading,
  busy,
  hasPriorExport,
  runButtonLabel,
  executionOrder,
  filesRows,
  statusMeta,
  graphStats,
  requirementsText,
  exportedAtLabel,
  exportFormatLabel,
  handleClear,
  handleDownload,
  handleRun,
} = useSaveCode({
  workflowId: toRef(props, 'workflowId'),
  workflowName: toRef(props, 'workflowName'),
  open,
});
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.node-info-dialog__clear {
  flex-shrink: 0;
}

.node-info-dialog__clear:hover {
  background: rgba(251, 191, 36, 0.12);
}

.node-info-dialog__body {
  overflow-y: auto;
}

.node-info-dialog :deep(.editor-node-panel) {
  padding: 8px;
  /* Allow the dialog body to scroll past the artifact table. */
  min-height: 0;
  flex: 1 1 auto;
  overflow: visible;
}

.node-info-dialog :deep(.node-info-dialog__clear.q-btn) {
  min-height: 36px;
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 600;
}

.node-info-dialog :deep(.node-info-dialog__clear.q-btn .q-icon) {
  font-size: 1.35em;
}

.save-code-files-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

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
      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="filter_list"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Add one or more filter conditions (combined with AND). Apply to preview matching
          rows before running the full workflow.
        </p>
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Data you are filtering"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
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
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="filter-controls q-mb-sm">
        <div
          v-if="showComparisonHint"
          class="filter-controls__hint text-caption q-mb-sm"
        >
          Numeric comparison when possible; otherwise compared as text.
        </div>

        <div
          v-if="conditions.length > 1"
          class="filter-controls__logic text-caption q-mb-xs"
        >
          All conditions must match (AND).
        </div>

        <div
          v-for="(condition, idx) in conditions"
          :key="condition.id"
          class="filter-condition"
        >
          <div
            v-if="idx > 0"
            class="filter-condition__join text-caption"
          >
            AND
          </div>
          <div class="filter-condition__row row items-center no-wrap q-col-gutter-sm">
            <div class="filter-condition__field">
              <q-select
                v-model="condition.column"
                :options="columnOptions"
                label="Column"
                emit-value
                map-options
                dense
                filled
                dark
                hide-bottom-space
                placeholder="Choose column"
              >
                <template #prepend>
                  <q-icon name="view_column" />
                </template>
              </q-select>
            </div>
            <div class="filter-condition__field">
              <q-select
                v-model="condition.operator"
                :options="FILTER_OPERATORS"
                label="Condition"
                emit-value
                map-options
                dense
                filled
                dark
                hide-bottom-space
              >
                <template #prepend>
                  <q-icon name="filter_alt" />
                </template>
              </q-select>
            </div>
            <div class="filter-condition__field">
              <q-input
                v-model="condition.value"
                label="Value"
                dense
                filled
                dark
                clearable
                hide-bottom-space
                @keyup.enter="handleApply"
              >
                <template #prepend>
                  <q-icon name="edit" />
                </template>
              </q-input>
            </div>
            <div class="filter-condition__actions row items-center no-wrap">
              <q-btn
                v-if="conditions.length > 1"
                flat
                round
                dense
                icon="remove"
                color="negative"
                aria-label="Remove condition"
                @click="removeCondition(idx)"
              >
                <q-tooltip>Remove condition</q-tooltip>
              </q-btn>
              <q-btn
                v-if="idx === conditions.length - 1"
                flat
                round
                dense
                icon="add"
                color="primary"
                aria-label="Add condition"
                @click="addCondition"
              >
                <q-tooltip>Add condition</q-tooltip>
              </q-btn>
            </div>
          </div>
        </div>

        <div class="row justify-end q-mt-sm">
          <q-btn
            color="primary"
            label="Apply filter"
            icon="check_circle"
            :disable="!canApply"
            dense
            unelevated
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <div class="upstream-preview q-mt-md">
        <PlotlyTablePreview
          v-if="hasResultTable"
          title="Filtered result"
          :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="applying"
          :loading="applying"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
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
        <div
          v-if="resultStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ resultStatsSummary }}
        </div>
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
import {
  FILTER_OPERATORS,
  COMPARISON_OPERATORS,
  defaultFilterCondition,
  parseFilterPipelineFromFormData,
  validateFilterPipeline,
  buildFilterFormData,
} from './utils/filterPipeline';

defineOptions({ name: 'FilterNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

let nextConditionId = 1;

function createCondition(partial = {}) {
  const base = defaultFilterCondition();
  return {
    id: nextConditionId++,
    column: partial.column ?? base.column,
    operator: partial.operator ?? base.operator,
    value: partial.value ?? base.value,
  };
}

const conditions = ref([createCondition()]);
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

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

const upstreamStatsSummary = computed(() => statsSummary(sourceNodeItem.value));
const resultStatsSummary = computed(() => statsSummary(nodeItem.value));

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const showComparisonHint = computed(
  () => conditions.value.some((c) => COMPARISON_OPERATORS.has(c.operator)),
);

const canApply = computed(
  () => !validateFilterPipeline(conditions.value, availableColumns.value),
);

function addCondition() {
  conditions.value.push(createCondition());
}

function removeCondition(index) {
  if (conditions.value.length <= 1) return;
  conditions.value.splice(index, 1);
}

function pruneInvalidColumns() {
  const allowed = new Set(availableColumns.value);
  conditions.value.forEach((condition) => {
    if (condition.column && !allowed.has(condition.column)) {
      condition.column = null;
    }
  });
}

function restoreConditionsFromFormData(formData) {
  const parsed = parseFilterPipelineFromFormData(formData);
  conditions.value = parsed.map((item) => createCondition(item));
}

watch(
  () => JSON.stringify(parseFilterPipelineFromFormData(nodeItem.value?.formData)),
  (incomingJson) => {
    const currentJson = JSON.stringify(
      conditions.value.map(({ column, operator, value }) => ({ column, operator, value })),
    );
    if (incomingJson !== currentJson) {
      restoreConditionsFromFormData(nodeItem.value?.formData);
    }
  },
  { immediate: true },
);

watch(availableColumns, pruneInvalidColumns);

async function handleApply() {
  const validationError = validateFilterPipeline(conditions.value, availableColumns.value);
  if (validationError) {
    $q.notify({ type: 'warning', message: validationError });
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = buildFilterFormData(conditions.value, nodeItem.value.id);
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Filter applied successfully' });
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply filter',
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
    conditions.value = [createCondition()];
  },
  buildFormPayload: () => buildFilterFormData(conditions.value, nodeItem.value.id),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.filter-controls__hint,
.filter-controls__logic {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.filter-condition__join {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.6));
  padding: 2px 0 4px;
  letter-spacing: 0.04em;
}

.filter-condition__row {
  flex-wrap: nowrap;
}

.filter-condition__field {
  flex: 1 1 0;
  min-width: 0;
}

.filter-condition__actions {
  flex: 0 0 auto;
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

@media (max-width: 599px) {
  .filter-condition__row {
    flex-wrap: wrap;
  }

  .filter-condition__field {
    flex: 1 1 100%;
  }
}
</style>

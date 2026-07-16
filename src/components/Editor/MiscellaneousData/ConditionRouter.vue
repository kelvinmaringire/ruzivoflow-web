<template>
  <div class="editor-node-panel condition-router-node-container">
    <div
      v-if="!hasParentConnection"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node’s left port to the previous step first
        (for example Filter, Aggregation, or Read CSV).
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="alt_route"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Ask a simple yes/no question about a table column, then send the
          workflow down the <strong>Yes</strong> or <strong>No</strong> path.
          Example: “If the average score is at least 0.9, save the file;
          otherwise filter again.”
        </p>
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Data from the previous step"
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
            {{ upstreamPlaceholderMessage }}
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="column q-gutter-md q-mb-md">
        <!-- Step 1 -->
        <div class="router-step">
          <div class="router-step__title">
            1. Build the question
          </div>
          <p class="text-caption router-step__help q-mb-sm">
            Choose a column and how to summarize it, then type what to compare against.
          </p>

          <div class="row q-col-gutter-sm">
            <div class="col-12 col-sm-7">
              <q-select
                v-model="column"
                :options="columnOptions"
                label="Which column"
                emit-value
                map-options
                dense
                filled
                dark
                clearable
                :disable="!columnOptions.length"
                :hint="columnFieldHint"
              >
                <template #prepend>
                  <q-icon name="view_column" />
                </template>
                <template #no-option>
                  <q-item>
                    <q-item-section class="text-grey">
                      Run a previous step that produces a table so columns appear here.
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>
            </div>
            <div class="col-12 col-sm-5">
              <q-select
                v-model="aggregate"
                :options="ROUTER_AGGREGATES"
                label="How to summarize rows"
                emit-value
                map-options
                dense
                filled
                dark
                hint="Many rows become one value before comparing."
              >
                <template #prepend>
                  <q-icon name="functions" />
                </template>
              </q-select>
            </div>
          </div>

          <div class="row q-col-gutter-sm q-mt-sm">
            <div class="col-12 col-sm-5">
              <q-select
                v-model="operator"
                :options="ROUTER_OPERATORS"
                label="Comparison"
                emit-value
                map-options
                dense
                filled
                dark
                hint="How the two sides relate."
              >
                <template #prepend>
                  <q-icon name="compare_arrows" />
                </template>
              </q-select>
            </div>
            <div class="col-12 col-sm-7">
              <q-input
                v-model="threshold"
                label="Compare against (type it)"
                dense
                filled
                dark
                clearable
                hint="Type the target on the right — e.g. 0.9 or pass."
                @keyup.enter="handleApply"
              >
                <template #prepend>
                  <q-icon name="straighten" />
                </template>
              </q-input>
            </div>
          </div>

          <div
            v-if="plainConditionSummary"
            class="router-if-banner q-mt-md"
          >
            <q-icon
              name="rule"
              size="sm"
              class="q-mr-xs"
            />
            <span>{{ plainConditionSummary }}</span>
          </div>
        </div>

        <!-- Step 2 -->
        <div class="router-step">
          <div class="router-step__title">
            2. Where should the workflow go next?
          </div>
          <p class="text-caption router-step__help q-mb-sm">
            Wire nodes from this router’s right port on the canvas, then assign them below.
          </p>

          <div
            v-if="!downstreamOptions.length"
            class="editor-node-intro editor-node-intro--warning"
          >
            <q-icon
              name="warning"
              color="orange-3"
              class="editor-node-intro__icon"
            />
            <p class="text-body2 editor-node-intro__text q-mb-none">
              Connect at least one next node from this router’s right port,
              then choose it for Yes and/or No.
            </p>
          </div>

          <div
            v-else
            class="row q-col-gutter-sm"
          >
            <div class="col-12 col-sm-6">
              <q-select
                v-model="trueBranch"
                :options="trueBranchOptions"
                label="If YES — run these"
                multiple
                emit-value
                map-options
                dense
                filled
                dark
                clearable
                use-chips
                hint="Runs when the question is true."
              >
                <template #prepend>
                  <q-icon
                    name="check_circle"
                    color="positive"
                  />
                </template>
              </q-select>
            </div>
            <div class="col-12 col-sm-6">
              <q-select
                v-model="falseBranch"
                :options="falseBranchOptions"
                label="If NO — run these"
                multiple
                emit-value
                map-options
                dense
                filled
                dark
                clearable
                use-chips
                hint="Runs when the question is false."
              >
                <template #prepend>
                  <q-icon
                    name="cancel"
                    color="negative"
                  />
                </template>
              </q-select>
            </div>
          </div>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply condition"
            icon="alt_route"
            dense
            unelevated
            :disable="!canApply"
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <q-list
        v-if="routeResult"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Result
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge :color="routeBadgeColor">
              {{ routeBadgeLabel }}
            </q-badge>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Question</q-item-label>
            <q-item-label>{{ conditionSummary }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Answer</q-item-label>
            <q-item-label>
              {{ formatBool(routeResult.condition_met) }}
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="routeResult.column">
          <q-item-section>
            <q-item-label caption>Checked column</q-item-label>
            <q-item-label>
              {{ routeResult.column }}
              <span
                v-if="routeResult.aggregate"
                class="text-caption text-grey-5"
              >
                ({{ routeResult.aggregate }})
              </span>
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Yes path (active)</q-item-label>
            <q-item-label>{{ formatBranchList(routeResult.active_branch_html_ids) }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Skipped path</q-item-label>
            <q-item-label>
              {{ formatBranchList(routeResult.inactive_branch_html_ids) }}
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item v-if="routeResult.message">
          <q-item-section>
            <q-item-label caption>Message</q-item-label>
            <q-item-label>{{ routeResult.message }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <div
        v-else-if="resultPlaceholderMessage"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="alt_route"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          {{ resultPlaceholderMessage }}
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
  ROUTER_OPERATORS,
  ROUTER_AGGREGATES,
  defaultConditionRouterState,
  parseConditionRouterFormData,
  validateConditionRouterState,
  buildConditionRouterFormData,
  buildRouteResultDisplay,
  buildConditionPlainSummary,
} from './utils/conditionRouterPipeline';

defineOptions({ name: 'ConditionRouterNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const column = ref(null);
const aggregate = ref('first');
const operator = ref('gte');
const threshold = ref('');
const trueBranch = ref([]);
const falseBranch = ref([]);
const applying = ref(false);

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => {
  const node = nodeItem.value;
  if (!node) return null;
  return editorStore.connections.find(
    (c) => c.workflow === node.workflow && c.targetId === node.html_id,
  );
});

const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

const hasParentConnection = computed(() => Boolean(incomingConnection.value?.sourceId));

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const hasParentResponse = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  return rd != null && typeof rd === 'object' && Object.keys(rd).length > 0;
});

const upstreamPlaceholderMessage = computed(() => {
  if (!hasParentResponse.value) {
    return 'Run the previous node first so a table appears here.';
  }
  return 'No table preview yet — run a previous step that outputs a table.';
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

const columnFieldHint = computed(() => {
  if (!columnOptions.value.length) {
    return 'Run a previous step that outputs a table so columns appear here.';
  }
  return 'Pick the column from the dropdown.';
});

function currentState() {
  return {
    column: column.value,
    aggregate: aggregate.value,
    operator: operator.value,
    threshold: threshold.value,
    trueBranch: trueBranch.value,
    falseBranch: falseBranch.value,
  };
}

const plainConditionSummary = computed(() => buildConditionPlainSummary(currentState()));

const outgoingConnections = computed(() => {
  const node = nodeItem.value;
  if (!node) return [];
  return editorStore.connections.filter(
    (c) => c.workflow === node.workflow && c.sourceId === node.html_id,
  );
});

const downstreamNodes = computed(() => {
  const byId = new Map(
    editorStore.node_items.map((n) => [n.html_id, n]),
  );
  const seen = new Set();
  const nodes = [];
  outgoingConnections.value.forEach((conn) => {
    const id = conn.targetId;
    if (!id || seen.has(id)) return;
    seen.add(id);
    const target = byId.get(id);
    nodes.push({
      html_id: id,
      name: target?.name || id,
      label: target?.name ? `${target.name}` : id,
    });
  });
  return nodes;
});

const downstreamOptions = computed(() => downstreamNodes.value.map(
  (n) => ({ label: n.label, value: n.html_id }),
));

const allowedBranchIds = computed(
  () => downstreamNodes.value.map((n) => n.html_id),
);

const trueBranchOptions = computed(() => {
  const taken = new Set(falseBranch.value);
  return downstreamOptions.value.filter((o) => !taken.has(o.value));
});

const falseBranchOptions = computed(() => {
  const taken = new Set(trueBranch.value);
  return downstreamOptions.value.filter((o) => !taken.has(o.value));
});

const validationError = computed(() => validateConditionRouterState(currentState(), {
  availableColumns: availableColumns.value,
  allowedBranchIds: allowedBranchIds.value,
}));

const canApply = computed(() => !validationError.value && !applying.value);

const routeResult = computed(
  () => buildRouteResultDisplay(nodeItem.value?.response_data),
);

const routeBadgeColor = computed(() => {
  const route = routeResult.value?.route;
  if (route === 'true') return 'positive';
  if (route === 'false') return 'negative';
  return 'grey';
});

const routeBadgeLabel = computed(() => {
  const route = routeResult.value?.route;
  if (route === 'true') return 'YES';
  if (route === 'false') return 'NO';
  return 'not checked yet';
});

const conditionSummary = computed(() => {
  const r = routeResult.value;
  if (!r) return '—';
  return buildConditionPlainSummary({
    column: r.column,
    aggregate: r.aggregate || 'first',
    operator: r.operator,
    threshold: r.threshold != null ? String(r.threshold) : '',
    trueBranch: [],
    falseBranch: [],
  });
});

const resultPlaceholderMessage = computed(() => {
  if (applying.value || routeResult.value) return '';
  return nodeItem.value?.response_data?.message
    ?? 'Finish the steps above, then click Apply condition.';
});

function formatBool(value) {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '—';
}

function formatBranchList(ids) {
  if (!ids?.length) return '—';
  const byId = new Map(downstreamNodes.value.map((n) => [n.html_id, n.name]));
  return ids.map((id) => byId.get(id) || id).join(', ');
}

function applyState(state) {
  const next = state || defaultConditionRouterState();
  column.value = next.column;
  aggregate.value = next.aggregate;
  operator.value = next.operator;
  threshold.value = next.threshold;
  trueBranch.value = [...next.trueBranch];
  falseBranch.value = [...next.falseBranch];
}

function pruneBranches() {
  const allowed = new Set(allowedBranchIds.value);
  trueBranch.value = trueBranch.value.filter((id) => allowed.has(id));
  falseBranch.value = falseBranch.value.filter((id) => allowed.has(id));
}

function pruneColumn() {
  if (column.value && availableColumns.value.length
    && !availableColumns.value.includes(column.value)) {
    column.value = null;
  }
}

watch(
  () => JSON.stringify(parseConditionRouterFormData(nodeItem.value?.formData)),
  (incomingJson) => {
    const currentJson = JSON.stringify(parseConditionRouterFormData(
      buildConditionRouterFormData(currentState(), nodeItem.value?.id),
    ));
    if (incomingJson !== currentJson) {
      applyState(parseConditionRouterFormData(nodeItem.value?.formData));
    }
  },
  { immediate: true },
);

watch(allowedBranchIds, pruneBranches);
watch(availableColumns, pruneColumn);

async function handleApply() {
  const error = validateConditionRouterState(currentState(), {
    availableColumns: availableColumns.value,
    allowedBranchIds: allowedBranchIds.value,
  });
  if (error) {
    $q.notify({ type: 'warning', message: error });
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = buildConditionRouterFormData(
      currentState(),
      nodeItem.value.id,
      sourceNodeItem.value?.response_data || null,
    );
    await editorStore.editNodeItemFormData(nodeItem.value);

    const result = buildRouteResultDisplay(nodeItem.value?.response_data);
    if (result?.route === 'true') {
      $q.notify({ type: 'positive', message: 'Condition is YES — Yes path will run' });
    } else if (result?.route === 'false') {
      $q.notify({ type: 'positive', message: 'Condition is NO — No path will run' });
    } else if (nodeItem.value?.response_data?.message) {
      $q.notify({ type: 'warning', message: nodeItem.value.response_data.message });
    } else {
      $q.notify({ type: 'positive', message: 'Condition applied' });
    }
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply condition',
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
    applyState(defaultConditionRouterState());
  },
  buildFormPayload: () => buildConditionRouterFormData(
    currentState(),
    nodeItem.value.id,
  ),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.router-step__title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--enp-text, #e2e8f0);
  margin-bottom: 2px;
}

.router-step__help {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
  line-height: 1.45;
}

.router-if-banner {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  padding: 10px 12px;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid rgba(59, 130, 246, 0.28);
  background: rgba(59, 130, 246, 0.1);
  color: #e2e8f0;
  font-size: 0.9rem;
  line-height: 1.4;
}
</style>

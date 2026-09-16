<template>
  <q-page class="node-editor-page">
    <NodeEditorMobileGate v-if="isMobile" />

    <div v-else class="editor-shell">
      <NodeEditorLibrary
        :workflow-id="workflowId"
        :categories="editorStore.node_categories_chunk"
        @drag-start="onDragStart"
        @assistant-response="onAssistantResponse"
      />

      <NodeEditorCanvas
        :node-items="workflow?.node_items"
        :is-canvas-drag-over="isCanvasDragOver"
        :workflow-run-status="workflowRunStatus"
        :pause-requested="pauseRequested"
        :is-workflow-run-active="isWorkflowRunActive"
        :workflow-run-status-label="workflowRunStatusLabel"
        :transport-panel-class="transportPanelClass"
        :transport-indicator-class="transportIndicatorClass"
        :show-transport-play="showTransportPlay"
        :transport-play-label="transportPlayLabel"
        :transport-play-tooltip="transportPlayTooltip"
        :can-clear-canvas="canClearCanvas"
        :can-save-code="canSaveCode"
        :save-code-disabled="saveCodeDisabled"
        :scheduler-disabled="schedulerDisabled"
        :show-upgrade-to-pro="showUpgradeToPro"
        :on-drag-over="onDragOver"
        :on-drag-enter="onDragEnter"
        :on-drag-leave="onDragLeave"
        :on-drop="onDrop"
        @play="handleWorkflowPlay"
        @pause="handleWorkflowPause"
        @stop="handleWorkflowStop"
        @save-code="handleSaveCode"
        @schedule="handleSchedule"
        @node-prefetch="onNodePrefetch"
        @node-dblclick="onNodeDoubleClick"
        @node-contextmenu="onNodeRightClick"
        @canvas-contextmenu="onCanvasContextMenu"
        @upgrade-to-pro="goToBilling"
      />
    </div>

    <NodeContextMenu
      ref="nodeContextMenuRef"
      :nodeItem="contextMenuNodeItem"
      @open="onNodeDoubleClick"
      @delete="handleDelete"
      @duplicate="handleDuplicate"
    />

    <CanvasContextMenu
      ref="canvasContextMenuRef"
      :categories="editorStore.node_categories_chunk"
      :can-clear-canvas="canClearCanvas"
      :disable-clear="isWorkflowRunActive || clearingCanvas"
      @add-node="onAddNodeFromCanvasMenu"
      @clear-canvas="handleClearCanvas"
    />

    <NodeInfoDialog
      v-if="nodeInfoDialogShellMounted"
      v-model="nodeInfoDialog"
      :nodeItem="nodeItemInfo"
    />

    <AIAssistant
      v-model="aiAssistantDialog"
      :message="aiAssistantMessage"
      :summary="aiAssistantSummary"
      :graph-changed="aiAssistantGraphChanged"
    />

    <SaveCode
      v-if="workflowId"
      v-model="showSaveCodeDialog"
      :workflow-id="workflowId"
      :workflow-name="workflow?.name"
    />

    <Scheduler
      v-if="workflowId"
      v-model="showSchedulerDialog"
      :workflow-id="workflowId"
      :workflow-name="workflow?.name"
    />

    <q-dialog
      v-model="showClearCanvasDialog"
      class="editor-clear-dialog"
    >
      <q-card class="editor-confirm-dialog" flat bordered>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Clear canvas</div>
        </q-card-section>

        <q-card-section class="text-grey-4">
          <div>
            Are you sure you want to clear
            <span class="text-negative text-weight-bold">{{ workflow?.name }}</span>?
          </div>
          <div class="q-mt-sm text-caption text-grey-5">
            This will permanently remove all associated nodes, data, and connections.
            This action is irreversible.
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            label="Clear"
            color="negative"
            unelevated
            rounded
            no-caps
            :loading="clearingCanvas"
            @click="confirmClearCanvas"
          />
          <q-btn
            flat
            rounded
            no-caps
            label="Cancel"
            color="primary"
            v-close-popup
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import {
  ref, computed, onMounted, onUnmounted, nextTick, watch, defineAsyncComponent,
} from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import NodeContextMenu from 'src/components/Editor/NodeContextMenu.vue';
import CanvasContextMenu from 'src/components/Editor/CanvasContextMenu.vue';
import AIAssistant from 'src/components/Editor/MiscellaneousData/AIAssistant.vue';
import NodeEditorMobileGate from 'src/components/Editor/NodeEditor/NodeEditorMobileGate.vue';
import NodeEditorLibrary from 'src/components/Editor/NodeEditor/NodeEditorLibrary.vue';
import NodeEditorCanvas from 'src/components/Editor/NodeEditor/NodeEditorCanvas.vue';
import SaveCode from 'src/components/Editor/SaveCode.vue';
import Scheduler from 'src/components/Editor/Scheduler.vue';
import { preloadNodePanel } from 'src/components/Editor/nodePanels';
import { useEditorStore } from 'src/stores/editor-store';
import { usePricingStore } from 'src/stores/pricing-store';
import { useNodeEditorRoute } from 'src/composables/nodeEditor/useNodeEditorRoute';
import { useNodeRunVisuals } from 'src/composables/nodeEditor/useNodeRunVisuals';
import { useWorkflowTransport } from 'src/composables/nodeEditor/useWorkflowTransport';
import { useJsPlumbCanvas } from 'src/composables/nodeEditor/useJsPlumbCanvas';
import { useNodeEditorAssistant } from 'src/composables/nodeEditor/useNodeEditorAssistant';

const loadNodeInfoDialog = () => import('src/components/Editor/NodeInfoDialog.vue');
const NodeInfoDialog = defineAsyncComponent(loadNodeInfoDialog);

/** Best-effort prefetch of the dialog shell; `import()` dedupes repeat calls. */
const warmNodeInfoDialog = () => loadNodeInfoDialog().catch(() => {});

const editorStore = useEditorStore();
const pricingStore = usePricingStore();
const $q = useQuasar();
const router = useRouter();

const { workflowId, workflow } = useNodeEditorRoute();

const contextMenuNodeItem = ref({});
const nodeContextMenuRef = ref(null);
const canvasContextMenuRef = ref(null);
const canvasContextMenuPosition = ref({ left: 40, top: 40 });
const nodeInfoDialog = ref(false);
const nodeItemInfo = ref({});
const nodeInfoDialogShellMounted = ref(false);
const clearingCanvas = ref(false);
const showClearCanvasDialog = ref(false);
const showSaveCodeDialog = ref(false);
const showSchedulerDialog = ref(false);

watch(nodeInfoDialog, (open) => {
  if (open) nodeInfoDialogShellMounted.value = true;
});

const getNodeItems = () => workflow.value?.node_items || [];
const getWorkflow = () => workflow.value;

const nodeRunVisuals = useNodeRunVisuals(getNodeItems);

const {
  workflowRunStatus,
  pauseRequested,
  isWorkflowRunActive,
  workflowRunStatusLabel,
  transportPanelClass,
  transportIndicatorClass,
  showTransportPlay,
  transportPlayLabel,
  transportPlayTooltip,
  handleWorkflowPlay,
  handleWorkflowPause,
  handleWorkflowStop,
  stopWorkflowRun,
} = useWorkflowTransport({
  workflowId,
  getWorkflow,
  getNodeItems,
  nodeRunVisuals,
});

const {
  isCanvasDragOver,
  initJsPlumb,
  applyAssistantGraph,
  onDragStart,
  onDragOver,
  onDragEnter,
  onDragLeave,
  onDrop,
  addNodeToCanvas,
  deleteNodeFromCanvas,
  duplicateNodeOnCanvas,
  executeClearWorkflowCanvas,
} = useJsPlumbCanvas({ workflowId, getWorkflow });

const {
  aiAssistantDialog,
  aiAssistantMessage,
  aiAssistantSummary,
  aiAssistantGraphChanged,
  onAssistantResponse,
} = useNodeEditorAssistant({ applyAssistantGraph });

const isMobile = computed(() => $q.screen.lt.md);

const HIDDEN_NODE_ORIGINAL_IDS = new Set(['save_code', 'savecode', 'scheduler']);

function isVisibleCanvasNodeItem(item) {
  const originalId = String(item?.original_id || '').toLowerCase();
  return !HIDDEN_NODE_ORIGINAL_IDS.has(originalId);
}

const canClearCanvas = computed(() => {
  const wf = workflow.value;
  if (!wf) return false;
  const visible = (wf.node_items || []).filter(isVisibleCanvasNodeItem);
  return visible.length > 0 || (wf.connections?.length || 0) > 0;
});

const canSaveCode = computed(() => {
  const wf = workflow.value;
  if (!wf) return false;
  return (wf.node_items || []).some(isVisibleCanvasNodeItem);
});

const saveCodeDisabled = computed(() => pricingStore.saveCodeDisabled);
const schedulerDisabled = computed(() => pricingStore.schedulerDisabled);
const showUpgradeToPro = computed(() => pricingStore.activeApiPlan?.slug !== 'pro');

useMeta(() => ({
  title: workflow.value?.name || 'Node editor',
}));

onMounted(async () => {
  if (isMobile.value) {
    $q.notify({
      type: 'warning',
      message: 'Node editor is desktop-only for now.',
      position: 'top',
    });
    router.replace({ name: 'workflows' });
    return;
  }

  if (!pricingStore.entitlementsLoaded) {
    await pricingStore.fetchPlans().catch(() => null);
  }
  // Always refresh /pricing/me/ so admin plan changes unlock without a full reload race.
  await pricingStore.fetchMyEntitlements().catch(() => null);

  // App.vue's global preload of these runs in the background and may not have
  // resolved yet on a deep link straight into the editor — refresh them here too
  // (same pattern as EditorHome.vue) so `workflow.value` below reflects real data
  // instead of bouncing to /workflows because the store just hadn't loaded yet.
  await Promise.all([
    editorStore.fetchWorkflows().catch(() => null),
    editorStore.fetchNodeItems().catch(() => null),
    editorStore.fetchConnections().catch(() => null),
  ]);
  void editorStore.fetchNodeCategories();
  void editorStore.fetchNodes();

  await nextTick();

  const container = document.getElementById('canvas');
  if (!container || !workflow.value) {
    router.push({ name: 'workflows' });
    return;
  }

  initJsPlumb(container);
});

onUnmounted(() => {
  void stopWorkflowRun();
  nodeRunVisuals.clearWorkflowRunHighlights();
  nodeRunVisuals.clearNodeRunStates();
});

/**
 * Warm the dialog shell and the node's own panel chunk on hover, so the second
 * click of a double-click has nothing left to download. Both imports are
 * idempotent — repeat hovers reuse the in-flight or settled promise.
 */
function onNodePrefetch(nodeItem) {
  void warmNodeInfoDialog();
  preloadNodePanel(nodeItem);
}

function onNodeDoubleClick(nodeItem) {
  nodeItemInfo.value = nodeItem;
  nodeInfoDialog.value = true;
}

function onNodeRightClick(evt, nodeItem) {
  contextMenuNodeItem.value = nodeItem;
  onNodePrefetch(nodeItem);
  nodeContextMenuRef.value?.show(evt);
}

function onCanvasContextMenu(evt) {
  canvasContextMenuPosition.value = { left: evt.offsetX, top: evt.offsetY };
  canvasContextMenuRef.value?.show(evt);
}

async function onAddNodeFromCanvasMenu(node) {
  const { left, top } = canvasContextMenuPosition.value;
  await addNodeToCanvas(node, { left: left - 20, top: top - 20 });
}

async function handleDelete(item) {
  await deleteNodeFromCanvas(item);
}

async function handleDuplicate(item) {
  await duplicateNodeOnCanvas(item);
}

function handleClearCanvas() {
  if (isWorkflowRunActive.value || clearingCanvas.value || !canClearCanvas.value) return;
  showClearCanvasDialog.value = true;
}

function handleSaveCode() {
  if (isWorkflowRunActive.value || !canSaveCode.value || saveCodeDisabled.value) return;
  showSaveCodeDialog.value = true;
}

function handleSchedule() {
  if (isWorkflowRunActive.value || !canClearCanvas.value || schedulerDisabled.value) return;
  showSchedulerDialog.value = true;
}

function goToBilling() {
  router.push({ name: 'billing' });
}

async function confirmClearCanvas() {
  if (clearingCanvas.value) return;

  clearingCanvas.value = true;
  try {
    const cleared = await executeClearWorkflowCanvas();
    if (cleared) {
      showClearCanvasDialog.value = false;
    }
  } finally {
    clearingCanvas.value = false;
  }
}
</script>

<style lang="scss">
@import 'src/css/node-editor.scss';

.node-editor-page {
  background: radial-gradient(circle at top right, #1f2937 0%, #111827 40%, #0b1220 100%);
  min-height: calc(100vh - 52px);
  height: calc(100vh - 52px);
  overflow: hidden;
}

.editor-shell {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 12px;
  padding: 8px;
  height: 100%;
  margin: 0;
  min-height: 0;
}

.editor-clear-dialog .q-dialog__backdrop {
  background: rgba(0, 0, 0, 0.68) !important;
  backdrop-filter: blur(8px);
}

.editor-confirm-dialog {
  border-radius: 18px;
  background: rgba(12, 12, 14, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(12px);
  color: #e2e8f0;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5);
}
</style>

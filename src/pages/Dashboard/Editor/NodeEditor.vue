<template>
  <q-page class="node-editor-page">
    <NodeEditorMobileGate v-if="isMobile" />

    <div v-else class="row q-col-gutter-md editor-shell">
      <NodeEditorLibrary
        :workflow-name="workflow?.name"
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
        :on-drag-over="onDragOver"
        :on-drag-enter="onDragEnter"
        :on-drag-leave="onDragLeave"
        :on-drop="onDrop"
        @play="handleWorkflowPlay"
        @pause="handleWorkflowPause"
        @stop="handleWorkflowStop"
        @node-dblclick="onNodeDoubleClick"
        @node-contextmenu="onNodeRightClick"
      />
    </div>

    <NodeContextMenu
      v-model="contextMenu"
      :nodeItem="contextMenuNodeItem"
      @open="onNodeDoubleClick"
      @delete="handleDelete"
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
  </q-page>
</template>

<script setup>
import {
  ref, computed, onMounted, onUnmounted, nextTick, watch, defineAsyncComponent,
} from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import NodeContextMenu from 'src/components/Editor/NodeContextMenu.vue';
import AIAssistant from 'src/components/Editor/MiscellaneousData/AIAssistant.vue';
import NodeEditorMobileGate from 'src/components/Editor/NodeEditor/NodeEditorMobileGate.vue';
import NodeEditorLibrary from 'src/components/Editor/NodeEditor/NodeEditorLibrary.vue';
import NodeEditorCanvas from 'src/components/Editor/NodeEditor/NodeEditorCanvas.vue';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodeEditorRoute } from 'src/composables/nodeEditor/useNodeEditorRoute';
import { useNodeRunVisuals } from 'src/composables/nodeEditor/useNodeRunVisuals';
import { useWorkflowTransport } from 'src/composables/nodeEditor/useWorkflowTransport';
import { useJsPlumbCanvas } from 'src/composables/nodeEditor/useJsPlumbCanvas';
import { useNodeEditorAssistant } from 'src/composables/nodeEditor/useNodeEditorAssistant';

const NodeInfoDialog = defineAsyncComponent(
  () => import('src/components/Editor/NodeInfoDialog.vue'),
);

const editorStore = useEditorStore();
const $q = useQuasar();
const router = useRouter();

const { workflowId, workflow } = useNodeEditorRoute();

const contextMenu = ref(false);
const contextMenuNodeItem = ref({});
const nodeInfoDialog = ref(false);
const nodeItemInfo = ref({});
const nodeInfoDialogShellMounted = ref(false);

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
  deleteNodeFromCanvas,
} = useJsPlumbCanvas({ workflowId, getWorkflow });

const {
  aiAssistantDialog,
  aiAssistantMessage,
  aiAssistantSummary,
  aiAssistantGraphChanged,
  onAssistantResponse,
} = useNodeEditorAssistant({ applyAssistantGraph });

const isMobile = computed(() => $q.screen.lt.md);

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

function onNodeDoubleClick(nodeItem) {
  nodeItemInfo.value = nodeItem;
  nodeInfoDialog.value = true;
}

function onNodeRightClick(evt, nodeItem) {
  contextMenuNodeItem.value = nodeItem;
  contextMenu.value = true;
}

async function handleDelete(item) {
  await deleteNodeFromCanvas(item);
  contextMenu.value = false;
}
</script>

<style lang="scss">
@import 'src/css/node-editor.scss';

.node-editor-page {
  background: radial-gradient(circle at top right, #1f2937 0%, #111827 40%, #0b1220 100%);
  min-height: 100%;
}

.editor-shell {
  padding: 12px;
}
</style>

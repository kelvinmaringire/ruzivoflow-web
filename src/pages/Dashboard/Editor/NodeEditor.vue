<template>
  <q-page class="node-editor-page">
    <div v-if="isMobile" class="mobile-block">
      <q-card class="mobile-block-card" flat bordered>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Desktop only</div>
          <div class="text-body2 text-grey-4 q-mt-xs">
            The workflow node editor is not available on mobile yet.
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            unelevated
            rounded
            color="primary"
            icon="arrow_back"
            label="Back to workflows"
            @click="router.push({ name: 'workflows' })"
          />
        </q-card-actions>
      </q-card>
    </div>
    <div class="row q-col-gutter-md editor-shell">
      <div class="col-md-3 col-12 library-column">
        <div
          v-if="workflowNodeItems && workflowNodeItems.name"
          class="workflow-header q-px-sm q-pt-sm q-pb-xs"
        >
          <q-btn
            dense
            unelevated
            rounded
            size="md"
            icon="keyboard_backspace"
            class="workflow-back-btn"
            @click="router.push({ name: 'workflows' })"
            aria-label="Back to workflows"
          >
            <q-tooltip class="bg-grey-10 text-grey-2">Back to workflows</q-tooltip>
          </q-btn>
          <div class="workflow-header-text">
            <div class="workflow-header-kicker">Workflow</div>
            <div class="workflow-title">{{ workflowNodeItems.name }}</div>
          </div>
        </div>

        <div class="node-library-shell flowchart-demo">
          <q-list class="node-library" separator>
            <q-expansion-item
              group="somegroup"
              :default-opened="index === 0"
              expand-separator
              :icon="cat.icon"
              :label="cat.name"
              :header-class="cat.header_class"
              v-for="(cat, index) in editorStore.node_categories_chunk"
              :key="cat.id"
            >
              <q-card flat class="node-library-card">
                <q-card-section class="node-library-card__body q-pt-sm q-pb-md">
                  <div
                    v-for="(chunk, chunkIndex) in cat.chunk_nodes"
                    :key="chunkIndex"
                    class="row q-mb-md"
                  >
                    <div v-for="node in chunk" :key="node.id" class="col-3">
                      <div
                        v-if="node.show"
                        :id="node.html_id"
                        class="window jtk-node relative library-node"
                        draggable="true"
                        @dragstart="onDragStart($event)"
                      >
                        <img
                          ondragstart="event.preventDefault();"
                          draggable="false"
                          class="node-icon"
                          :src="node.icon_url"
                        />
                        <span class="node-title">{{ node.name }}</span>
                      </div>
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>
          </q-list>
        </div>
      </div>
      <div class="col-md-9 col-12">
        <div
          v-if="workflowNodeItems && workflowNodeItems.node_items"
          @dragover="onDragOver($event)"
          @dragenter="onDragEnter($event)"
          @dragleave="onDragLeave($event)"
          @drop="onDrop($event)"
          :class="{ 'is-drag-over': isCanvasDragOver }"
          class="jtk-demo-canvas canvas-wide flowchart-demo jtk-surface jtk-surface-nopan"
          id="canvas"
        >
          <div v-if="!hasCanvasNodes" class="canvas-drop-hint">Drop nodes here</div>
          <div
            class="window jtk-node absolute"
            v-for="(node_item, index) in workflowNodeItems.node_items"
            :key="index"
            :id="node_item.html_id"
            :style="node_item.style_object"
            @dblclick="onNodeDoubleClick(node_item)"
            @contextmenu.prevent="onNodeRightClick($event, node_item)"
          >
            <img class="node-icon" :src="node_item.icon_url" />
            <span class="node-title">{{ node_item.name }}</span>
          </div>
        </div>
      </div>
    </div>
    <NodeContextMenu
    v-model="contextMenu"
    :nodeItem="contextMenuNodeItem"
    @rename="handleRename"
    @delete="handleDelete"
  />
  <NodeInfoDialog
    v-if="nodeInfoDialogShellMounted"
    v-model="nodeInfoDialog"
    :nodeItem="nodeItemInfo"
  />

  </q-page>
</template>

<script setup>
import {
  ref, computed, onMounted, nextTick, watch, defineAsyncComponent,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import {
  EVENT_DRAG_STOP, EVENT_CONNECTION, EVENT_CONNECTION_DETACHED, newInstance,
} from '@jsplumb/browser-ui';
import NodeContextMenu from 'src/components/Editor/NodeContextMenu.vue';
import { useEditorStore } from '../../../stores/editor-store';
import { api } from '../../../boot/axios';

const NodeInfoDialog = defineAsyncComponent(
  () => import('src/components/Editor/NodeInfoDialog.vue'),
);

const editorStore = useEditorStore();
const $q = useQuasar();

const jsPlumbInstance = ref(null);
const contextMenu = ref(false);
const contextMenuNodeItem = ref({});

const nodeInfoDialog = ref(false);
const nodeItemInfo = ref({});
/** Mount node panel after first open; keeps Monaco out of initial editor bundle. */
const nodeInfoDialogShellMounted = ref(false);
watch(nodeInfoDialog, (open) => {
  if (open) nodeInfoDialogShellMounted.value = true;
});
const isCanvasDragOver = ref(false);
const dragDepth = ref(0);

const router = useRouter();
const route = useRoute();
const isMobile = computed(() => $q.screen.lt.md);

const workflowNodeItems = computed(() => {
  if (!route.params.id || !editorStore.workflow_node_items) {
    return null;
  }

  const workflowId = JSON.parse(route.params.id);
  const workflows = editorStore.workflow_node_items;
  const workflow = workflows.find((wf) => wf.id === workflowId);

  return workflow || null;
});

useMeta(() => ({
  title: workflowNodeItems.value?.name || 'Node editor',
}));

const hasCanvasNodes = computed(() => {
  const items = workflowNodeItems.value?.node_items;
  return Array.isArray(items) && items.length > 0;
});

function addEndpointsToNode(nodeElement, type) {
  const js = jsPlumbInstance.value;
  switch (type) {
    case 'sourceAnchor':
      js.addEndpoint(nodeElement, { anchors: 'Right', source: true });
      break;
    case 'targetAnchor':
      js.addEndpoint(nodeElement, { anchor: 'Left', target: true });
      break;
    case 'sourceTargetAnchor':
      js.addEndpoint(nodeElement, { anchors: 'Right', source: true });
      js.addEndpoint(nodeElement, { anchor: 'Left', target: true });
      break;
    default:
      $q.notify({
        type: 'negative',
        message: 'Something is wrong with this node. Please contact the dev team.',
        position: 'top',
      });
  }
}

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

  if (!container) {
    router.push({ name: 'workflows' });
  }

  jsPlumbInstance.value = newInstance({
    container,
    endpoint: 'Dot',
    connector: 'Bezier',
    maxConnections: 3,
    dragOptions: {
      containment: 'parentEnclosed',
    },
    endpointStyle: { fill: '#ff9800' },
    paintStyle: { strokeWidth: 3, stroke: '#ff9800' },
  });

  jsPlumbInstance.value.setSuspendDrawing(true);

  workflowNodeItems.value.node_items.forEach((nodeItem) => {
    const node = document.getElementById(nodeItem.html_id);
    addEndpointsToNode(node, nodeItem.type);
  });

  workflowNodeItems.value.connections.forEach((conn) => {
    const sourceNode = document.getElementById(conn.sourceId);
    const targetNode = document.getElementById(conn.targetId);

    jsPlumbInstance.value.connect({
      source: sourceNode,
      target: targetNode,
      anchors: ['Right', 'Left'],
    });
  });

  jsPlumbInstance.value.setSuspendDrawing(false, true);

  jsPlumbInstance.value.bind(EVENT_DRAG_STOP, (payload) => {
    payload.elements.forEach((el) => {
      const { id } = el; // Element's ID
      const left = el.pos.x; // X-coordinate (left)
      const top = el.pos.y; // Y-coordinate (top)

      const posNodeItem = workflowNodeItems.value.node_items.find((item) => item.html_id === id);
      if (posNodeItem) {
        // Optionally, save the new position to your server via an API call
        api.patch(`thedataeditor/node_item/${posNodeItem.id}/`, {
          style_object: {
            top: `${top}px`,
            left: `${left}px`,
          },
        })
          .then((response) => {
            editorStore.editNodeItem(response.data);
          })
          .catch(() => {
            $q.notify({
              type: 'warning',
              message: 'Could not save node position.',
              position: 'top',
            });
          });
      }
    });
  });

  jsPlumbInstance.value.bind(EVENT_CONNECTION, (payload) => {
    api.post('thedataeditor/connection/', { workflow: JSON.parse(route.params.id), sourceId: payload.sourceId, targetId: payload.targetId })
      .then((response) => {
        editorStore.addConnection(response.data);
      });
  });

  jsPlumbInstance.value.bind(EVENT_CONNECTION_DETACHED, (payload) => {
    const conn = workflowNodeItems.value.connections.find((con) => con.sourceId === payload.sourceId
    && con.targetId === payload.targetId);

    if (conn) {
      api.delete(`thedataeditor/connection/${conn.id}/`)
        .then(() => {
          editorStore.deleteConnection(conn);
        });
    }
  });
});

function onDragStart(event) {
  event.dataTransfer.setData('text/plain', event.target.id);
}

function onDragOver(event) {
  event.preventDefault();
}

function onDragEnter(event) {
  event.preventDefault();
  dragDepth.value += 1;
  isCanvasDragOver.value = true;
}

function onDragLeave(event) {
  event.preventDefault();
  dragDepth.value = Math.max(0, dragDepth.value - 1);
  if (dragDepth.value === 0) {
    isCanvasDragOver.value = false;
  }
}

async function onDrop(event) {
  isCanvasDragOver.value = false;
  dragDepth.value = 0;
  const OriginalId = event.dataTransfer.getData('text');
  const node = editorStore.nodes.find((nod) => nod.html_id === OriginalId);
  // Catalog fields: node.name (e.g. "Get API"), node.html_id (e.g. get_api)
  //  — see NodeInfoDialog componentMap.
  const newNodeItem = {
    node: node.id,
    original_name: node.name,
    original_id: node.html_id,
    name: node.name,
    html_id: node.html_id + new Date().getTime(),
    icon: node.icon,
    icon_url: node.icon_url,
    type: node.type,
    style_object: {
      left: `${event.offsetX - 20}px`,
      top: `${event.offsetY - 20}px`,
    },
    formData: {},
    response_data: {},
    workflow: JSON.parse(route.params.id),
  };
  try {
    const response = await api.post('thedataeditor/node_item/', newNodeItem);
    const nodeItem = response.data;
    // workflowNodeItems.value.node_items.push(nodeItem);
    editorStore.addNodeItem(nodeItem);
    await nextTick();
    const nod = document.getElementById(nodeItem.html_id);
    addEndpointsToNode(nod, nodeItem.type);
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: 'Could not add node.',
      caption: err?.response?.data?.detail || err?.message || undefined,
      position: 'top',
    });
  }
}
function onNodeDoubleClick(nodeItem) {
  nodeItemInfo.value = nodeItem;
  nodeInfoDialog.value = true;
}
function onNodeRightClick(evt, nodeItem) {
  contextMenuNodeItem.value = nodeItem;
  contextMenu.value = true;
}
function handleRename() {
  // Reserved for future rename flow
}

async function handleDelete(item) {
  jsPlumbInstance.value.setSuspendDrawing(true);

  const { connections } = workflowNodeItems.value;
  const relatedConnections = connections.filter(
    (conn) => conn.sourceId === item.html_id || conn.targetId === item.html_id,
  );
  relatedConnections.forEach((conn) => editorStore.deleteConnection(conn));

  const nod = document.getElementById(item.html_id);
  jsPlumbInstance.value.removeAllEndpoints(nod);
  jsPlumbInstance.value.unmanage(nod);

  await editorStore.deleteNodeItem(item);

  jsPlumbInstance.value.setSuspendDrawing(false, true);

  contextMenu.value = false;

  window.location.reload();
}
</script>

<style>
.node-editor-page {
  background: radial-gradient(circle at top right, #1f2937 0%, #111827 40%, #0b1220 100%);
  min-height: 100%;
}

.mobile-block {
  padding: 16px;
}

.mobile-block-card {
  max-width: 520px;
  margin: 0 auto;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.editor-shell {
  padding: 12px;
}

.library-column {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  max-height: calc(100vh - 100px);
}

.workflow-header {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  border-radius: 16px;
  border: 1px solid rgba(147, 197, 253, 0.22);
  background: rgba(2, 6, 23, 0.42);
  backdrop-filter: blur(10px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.workflow-back-btn {
  color: #e2e8f0;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(2, 6, 23, 0.35);
}

.workflow-back-btn:hover {
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.10);
}

.workflow-back-btn:active {
  transform: translateY(1px);
}

.workflow-header-text {
  min-width: 0;
  padding-right: 8px;
  flex: 1;
}

.workflow-header-kicker {
  font-size: 11px;
  line-height: 1.1;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.65);
}

.workflow-title {
  color: #e5e7eb;
  letter-spacing: 0.01em;
  text-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
  font-weight: 700;
  line-height: 1.2;
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-library-shell {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid rgba(147, 197, 253, 0.25);
  border-radius: 16px;
  background-color: #0f172a;
  background-image:
    linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px);
  background-size: 24px 24px;
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.6), 0 10px 30px rgba(2, 6, 23, 0.35);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  -webkit-overflow-scrolling: touch;
}

#canvas {
  height: calc(100vh - 100px);
  position: relative;
  border: 1px solid rgba(147, 197, 253, 0.25);
  border-radius: 16px;
  background-color: #0f172a;
  background-image:
    linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px);
  background-size: 24px 24px;
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.6), 0 10px 30px rgba(2, 6, 23, 0.35);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
}

#canvas.is-drag-over {
  border-color: #38bdf8;
  background-color: #0a192f;
  box-shadow: inset 0 0 0 2px rgba(56, 189, 248, 0.45), 0 0 0 4px rgba(56, 189, 248, 0.15);
}

.canvas-drop-hint {
  position: absolute;
  left: 50%;
  top: 16px;
  transform: translateX(-50%);
  z-index: 5;
  pointer-events: none;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px dashed rgba(125, 211, 252, 0.65);
  background: rgba(2, 6, 23, 0.7);
  color: #cbd5e1;
  font-size: 12px;
  letter-spacing: 0.03em;
}

.node-library {
  background: transparent;
  padding: 4px 6px 10px;
}

.node-library .q-item__label,
.node-library .q-expansion-item__toggle-icon,
.node-library .q-item__section--main {
  color: #e2e8f0;
}

.node-library .q-expansion-item__container > .q-item {
  border-radius: 12px;
  margin: 4px 2px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.12);
}

.node-library .q-expansion-item__container > .q-item:hover {
  background: rgba(56, 189, 248, 0.1);
  border-color: rgba(56, 189, 248, 0.28);
}

.node-library .q-expansion-item__container {
  border-bottom: none;
}

.node-library .q-expansion-item__content {
  background: transparent;
}

.node-library-card {
  background: rgba(2, 6, 23, 0.35) !important;
  border: 1px solid rgba(148, 163, 184, 0.1) !important;
  border-radius: 12px !important;
  margin: 0 4px 8px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
}

.node-library-card__body {
  background: transparent;
}

.node-library-card__body .row > .col-3 {
  padding-bottom: 6px;
}

.library-node {
  border-color: rgba(148, 163, 184, 0.35);
  box-shadow: 0 6px 16px rgba(2, 6, 23, 0.35);
}

.library-node:hover {
  border-color: rgba(56, 189, 248, 0.65);
}

#canvas {
  overflow: hidden;
}

.demo {
  /* for IE10+ touch devices */
  touch-action: none;
}

.node-title {
  position: absolute;
  top: 48px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  color: #e2e8f0;
  font-weight: 600;
  text-align: center;
  width: 78px;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

.node-icon {
  position: relative;
  height: 24px;
  width: 24px;
}

.flowchart-demo .window {
  border: 1px solid rgba(148, 163, 184, 0.45);
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.35);
  border-radius: 50%;
  width: 46px;
  height: 46px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  text-align: center;
  z-index: 20;
  background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
  color: #0f172a;
  font-family: Inter, Helvetica, sans-serif;
  padding: 0.25em;
  font-size: 0.9em;
  transition: box-shadow 0.15s ease-in, transform 0.15s ease-in, border-color 0.15s ease-in;
}

/* Relative positioning */
.flowchart-demo .window.relative {
  position: relative;
}

/* Absolute positioning */
.flowchart-demo .window.absolute {
  position: absolute;
}

.flowchart-demo .window:hover {
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.5);
  border-color: rgba(56, 189, 248, 0.75);
  transform: translateY(-1px);
}

.flowchart-demo .active {
  border: 1px dotted green;
}

.flowchart-demo .hover {
  border: 1px dotted red;
}

.flowchart-demo .jtk-connector {
  z-index: 4;
  stroke: #38bdf8;
}

.flowchart-demo .jtk-endpoint,
.endpointTargetLabel,
.endpointSourceLabel {
  z-index: 21;
  cursor: pointer;
  filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.65));
}

.flowchart-demo .aLabel {
  background-color: white;
  padding: 0.4em;
  font: 12px sans-serif;
  color: #444;
  z-index: 21;
  border: 1px dotted gray;
  opacity: 0.8;
  cursor: pointer;
}

.flowchart-demo .aLabel.jtk-hover {
  background-color: #5c96bc;
  color: white;
  border: 1px solid white;
}

.window.jtk-connected {
  border: 1px solid #34d399;
}

.jtk-drag {
  outline: 3px solid rgba(56, 189, 248, 0.8) !important;
  outline-offset: 1px;
}

path,
.jtk-endpoint {
  cursor: pointer;
}

.jtk-overlay {
  background-color: transparent;
}

.context-menu {
  position: absolute;
  width: 150px;
  z-index: 25;
}
</style>

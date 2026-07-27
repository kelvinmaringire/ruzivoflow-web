import { ref, nextTick } from 'vue';
import { useQuasar } from 'quasar';
import {
  EVENT_DRAG_STOP,
  EVENT_CONNECTION,
  EVENT_CONNECTION_DETACHED,
  INTERCEPT_BEFORE_DROP,
  newInstance,
} from '@jsplumb/browser-ui';
import { useEditorStore } from 'src/stores/editor-store';
import { useAuthStore } from 'src/stores/auth-store';
import { usePricingStore } from 'src/stores/pricing-store';
import { api } from 'src/boot/axios';
import { DEFAULT_SOURCE_MAX_CONNECTIONS } from 'src/utils/editorNodeUtils';
import { evaluateConnection, maxIncomingConnections } from 'src/utils/nodeConnectionEngine';
import { clearAiAssistantHistory } from 'src/utils/aiAssistantHistory';

/**
 * jsPlumb canvas: endpoints, connections, drag-drop node creation, position sync.
 */
/** Node catalog entries that are workflow-toolbar actions, not draggable canvas nodes. */
const HIDDEN_CANVAS_NODE_IDS = new Set([
  'save_code',
  'scheduler',
  'save_pipeline',
  'load_pipeline',
]);

function isHiddenCanvasNodeItem(nodeItem) {
  const originalId = String(nodeItem?.original_id || '').toLowerCase();
  const htmlId = String(nodeItem?.html_id || '').toLowerCase();
  return HIDDEN_CANVAS_NODE_IDS.has(originalId) || HIDDEN_CANVAS_NODE_IDS.has(htmlId);
}

export function useJsPlumbCanvas({ workflowId, getWorkflow }) {
  const $q = useQuasar();
  const editorStore = useEditorStore();
  const authStore = useAuthStore();

  const jsPlumbInstance = ref(null);
  const isCanvasDragOver = ref(false);
  const dragDepth = ref(0);

  function addEndpointsToNode(nodeElement, nodeItem) {
    const js = jsPlumbInstance.value;
    if (!js || !nodeElement) return;

    const type = nodeItem?.type;
    const maxTarget = maxIncomingConnections(nodeItem);
    const maxSource = DEFAULT_SOURCE_MAX_CONNECTIONS;

    switch (type) {
      case 'sourceAnchor':
        js.addEndpoint(nodeElement, {
          anchors: 'Right',
          source: true,
          maxConnections: maxSource,
        });
        break;
      case 'targetAnchor':
        js.addEndpoint(nodeElement, {
          anchor: 'Left',
          target: true,
          maxConnections: maxTarget,
        });
        break;
      case 'sourceTargetAnchor':
        js.addEndpoint(nodeElement, {
          anchors: 'Right',
          source: true,
          maxConnections: maxSource,
        });
        js.addEndpoint(nodeElement, {
          anchor: 'Left',
          target: true,
          maxConnections: maxTarget,
        });
        break;
      default:
        $q.notify({
          type: 'negative',
          message: 'Something is wrong with this node. Please contact the dev team.',
          position: 'top',
        });
    }
  }

  function getNodeItemByHtmlId(htmlId) {
    return (getWorkflow()?.node_items || []).find((n) => n.html_id === htmlId);
  }

  function getExistingSourceNodeItems(targetHtmlId) {
    return (getWorkflow()?.connections || [])
      .filter((c) => c.targetId === targetHtmlId)
      .map((c) => getNodeItemByHtmlId(c.sourceId))
      .filter(Boolean);
  }

  /**
   * Runs the nodeConnectionRules.json engine (port cardinality, data-type compatibility,
   * and category deny rules — e.g. Merge/Fuzzy Join/Predict's two input slots, Evaluation
   * unable to feed a chart node directly). Notifies the user and returns true when the
   * connection must be rejected.
   */
  /** Shared rule check — returns { allowed, reason } and never notifies. */
  function evaluateNodeConnection(sourceHtmlId, targetHtmlId) {
    const sourceItem = getNodeItemByHtmlId(sourceHtmlId);
    const targetItem = getNodeItemByHtmlId(targetHtmlId);
    if (!sourceItem || !targetItem) return { allowed: true };

    const existingSources = getExistingSourceNodeItems(targetHtmlId);
    return evaluateConnection(sourceItem, targetItem, existingSources);
  }

  function rejectInvalidConnection(sourceHtmlId, targetHtmlId) {
    const result = evaluateNodeConnection(sourceHtmlId, targetHtmlId);
    if (!result.allowed) {
      $q.notify({
        type: 'warning',
        message: result.reason || 'This connection is not allowed.',
        position: 'top',
      });
      return true;
    }
    return false;
  }

  /**
   * Replays the AI Assistant's proposed nodes/connections onto the canvas.
   * Invalid edges (port cardinality, type mismatch, etc.) are skipped silently —
   * unlike interactive drag-connect, this isn't a user action, so a rule
   * violation isn't worth a disruptive toast. Reasons are returned instead so
   * the caller can fold them into the assistant's own message/history.
   */
  async function applyAssistantGraph(nodeItems = [], connections = []) {
    if (!nodeItems.length || !jsPlumbInstance.value) {
      return { graphChanged: false, skippedConnections: [] };
    }

    const existingIds = new Set(
      (getWorkflow()?.node_items || []).map((item) => item.id),
    );

    const newItems = nodeItems.filter(
      (item) => !existingIds.has(item.id) && !isHiddenCanvasNodeItem(item),
    );
    if (!newItems.length) return { graphChanged: false, skippedConnections: [] };

    jsPlumbInstance.value.setSuspendDrawing(true);

    newItems.forEach((item) => {
      editorStore.addNodeItem(item);
    });

    await nextTick();

    newItems.forEach((item) => {
      const nodeEl = document.getElementById(item.html_id);
      addEndpointsToNode(nodeEl, item);
    });

    const existingConnKeys = new Set(
      (getWorkflow()?.connections || []).map(
        (conn) => `${conn.sourceId}->${conn.targetId}`,
      ),
    );

    const skippedConnections = [];

    (connections || []).forEach((conn) => {
      const key = `${conn.sourceId}->${conn.targetId}`;
      if (existingConnKeys.has(key)) return;

      const result = evaluateNodeConnection(conn.sourceId, conn.targetId);
      if (!result.allowed) {
        if (result.reason) skippedConnections.push(result.reason);
        return;
      }

      editorStore.addConnection(conn);
      existingConnKeys.add(key);

      const sourceNode = document.getElementById(conn.sourceId);
      const targetNode = document.getElementById(conn.targetId);
      if (sourceNode && targetNode) {
        jsPlumbInstance.value.connect({
          source: sourceNode,
          target: targetNode,
          anchors: ['Right', 'Left'],
        });
      }
    });

    jsPlumbInstance.value.setSuspendDrawing(false, true);
    return { graphChanged: true, skippedConnections };
  }

  function initJsPlumb(container) {
    jsPlumbInstance.value = newInstance({
      container,
      endpoint: 'Dot',
      connector: 'Bezier',
      maxConnections: DEFAULT_SOURCE_MAX_CONNECTIONS,
      dragOptions: {
        containment: 'parentEnclosed',
      },
      endpointStyle: { fill: '#ff9800' },
      paintStyle: { strokeWidth: 3, stroke: '#ff9800' },
    });

    const workflow = getWorkflow();
    if (!workflow) return;

    jsPlumbInstance.value.setSuspendDrawing(true);

    workflow.node_items.forEach((nodeItem) => {
      if (isHiddenCanvasNodeItem(nodeItem)) return;
      const node = document.getElementById(nodeItem.html_id);
      addEndpointsToNode(node, nodeItem);
    });

    workflow.connections.forEach((conn) => {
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
        const { id } = el;
        const left = el.pos.x;
        const top = el.pos.y;

        const posNodeItem = getWorkflow()?.node_items?.find((item) => item.html_id === id);
        if (posNodeItem) {
          api.patch(`api/node_editor/node_item/${posNodeItem.id}/`, {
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

    // Gate interactive drag-to-connect before jsPlumb ever draws the wire (see
    // https://community.jsplumbtoolkit.com/docs/6.x/ — Endpoint/Connection `beforeDrop` interceptor).
    // Programmatic connect() calls (applyAssistantGraph) don't go through this, so they use
    // rejectInvalidConnection directly instead.
    jsPlumbInstance.value.bind(INTERCEPT_BEFORE_DROP, (params) => (
      !rejectInvalidConnection(params.sourceId, params.targetId)
    ));

    jsPlumbInstance.value.bind(EVENT_CONNECTION, (payload) => {
      if (rejectInvalidConnection(payload.sourceId, payload.targetId)) {
        const conn = payload.connection?.connection ?? payload.connection;
        conn?.disconnect?.();
        return;
      }

      api.post('api/node_editor/connection/', {
        workflow: workflowId.value,
        sourceId: payload.sourceId,
        targetId: payload.targetId,
      })
        .then((response) => {
          editorStore.addConnection(response.data);
        });
    });

    jsPlumbInstance.value.bind(EVENT_CONNECTION_DETACHED, (payload) => {
      const conn = getWorkflow()?.connections?.find(
        (con) => con.sourceId === payload.sourceId && con.targetId === payload.targetId,
      );

      if (conn) {
        api.delete(`api/node_editor/connection/${conn.id}/`)
          .then(() => {
            editorStore.deleteConnection(conn);
          });
      }
    });
  }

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

  async function addNodeToCanvas(node, position) {
    if (!node || !workflowId.value) return null;
    const pricing = usePricingStore();
    const disabledIds = new Set(
      (pricing.disabledNodeHtmlIds || []).map((id) => String(id).toLowerCase()),
    );
    const htmlId = String(node.html_id || '').toLowerCase();
    const isDisabled = pricing.featureGates
      ? disabledIds.has(htmlId)
      : Boolean(node.disabled);
    if (isDisabled) return null;
    if (HIDDEN_CANVAS_NODE_IDS.has(htmlId)) return null;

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
        left: `${position.left}px`,
        top: `${position.top}px`,
      },
      formData: {},
      response_data: {},
      workflow: workflowId.value,
    };

    try {
      const response = await api.post('api/node_editor/node_item/', newNodeItem);
      const nodeItem = response.data;
      editorStore.addNodeItem(nodeItem);
      await nextTick();
      const nod = document.getElementById(nodeItem.html_id);
      addEndpointsToNode(nod, nodeItem);
      return nodeItem;
    } catch (err) {
      $q.notify({
        type: 'negative',
        message: 'Could not add node.',
        caption: err?.response?.data?.detail || err?.message || undefined,
        position: 'top',
      });
      return null;
    }
  }

  async function onDrop(event) {
    isCanvasDragOver.value = false;
    dragDepth.value = 0;
    const originalId = event.dataTransfer.getData('text');
    const node = editorStore.nodes.find((nod) => nod.html_id === originalId);
    if (!node) return;
    await addNodeToCanvas(node, { left: event.offsetX - 20, top: event.offsetY - 20 });
  }

  async function deleteNodeFromCanvas(item) {
    if (!jsPlumbInstance.value) return;

    jsPlumbInstance.value.setSuspendDrawing(true);

    const connections = getWorkflow()?.connections || [];
    const relatedConnections = connections.filter(
      (conn) => conn.sourceId === item.html_id || conn.targetId === item.html_id,
    );
    relatedConnections.forEach((conn) => editorStore.deleteConnection(conn));

    const nod = document.getElementById(item.html_id);
    if (nod) {
      jsPlumbInstance.value.removeAllEndpoints(nod);
      jsPlumbInstance.value.unmanage(nod);
    }

    await editorStore.deleteNodeItem(item);

    jsPlumbInstance.value.setSuspendDrawing(false, true);
    window.location.reload();
  }

  async function executeClearWorkflowCanvas() {
    const workflow = getWorkflow();
    if (!workflow || !jsPlumbInstance.value) return false;

    const items = [...(workflow.node_items || [])];
    const connections = [...(workflow.connections || [])];
    if (!items.length && !connections.length) return false;

    jsPlumbInstance.value.setSuspendDrawing(true);
    try {
      await Promise.all(
        connections.map((conn) => api.delete(`api/node_editor/connection/${conn.id}/`)),
      );
      await Promise.all(
        items.map((item) => api.delete(`api/node_editor/node_item/${item.id}/`)),
      );
      clearAiAssistantHistory(workflowId.value);
      window.location.reload();
      return true;
    } catch (err) {
      jsPlumbInstance.value.setSuspendDrawing(false, true);
      $q.notify({
        type: 'negative',
        message: 'Failed to clear canvas',
        caption: err?.response?.data?.detail || err?.message || undefined,
        position: 'top',
      });
      return false;
    }
  }

  async function duplicateNodeOnCanvas(item) {
    if (!jsPlumbInstance.value || !item?.id) return null;

    const access = authStore.token?.access;
    const headers = access ? { Authorization: `Bearer ${access}` } : {};

    try {
      const { data } = await api.post(
        `api/node_editor/node_item/${item.id}/duplicate/`,
        {},
        { headers },
      );
      editorStore.addNodeItem(data);
      await nextTick();
      const nod = document.getElementById(data.html_id);
      addEndpointsToNode(nod, data);
      $q.notify({
        type: 'positive',
        message: 'Node duplicated.',
        position: 'top',
      });
      return data;
    } catch (err) {
      $q.notify({
        type: 'negative',
        message: 'Could not duplicate node.',
        caption: err?.response?.data?.detail || err?.message || undefined,
        position: 'top',
      });
      return null;
    }
  }

  return {
    jsPlumbInstance,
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
  };
}

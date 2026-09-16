import { ref, nextTick } from 'vue';
import { useQuasar } from 'quasar';
import {
  EVENT_DRAG_STOP,
  EVENT_CONNECTION,
  EVENT_CONNECTION_DBL_CLICK,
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

  /**
   * Make a wire detachable from its target end only.
   *
   * jsPlumb lets you pull an existing connection off either end. Pulling it off
   * the SOURCE end is almost always a misfire — the user meant to drag a new
   * wire out of that node — and it silently deletes the connection, because
   * dropping it on empty canvas fires `connection:detach`.
   *
   * `Connection.isDetachable(ep)` resolves to `ep.connectionsDetachable` for
   * whichever end is being dragged (see the 6.x docs at
   * https://community.jsplumbtoolkit.com/docs/6.x/), so clearing it on the
   * source endpoint blocks that end and leaves the target end alone. jsPlumb
   * then reinterprets the grab as the start of a NEW connection, which aborts
   * harmlessly if it isn't dropped on a valid target.
   *
   * This has to be set AFTER the connection exists, not in `addEndpoint`:
   * Connection's constructor forces `detachable: false` on the whole wire if
   * either endpoint carries `connectionsDetachable: false`, and a wire that is
   * wholly undetachable can't be pulled off its target end either — which is
   * the half we want to keep.
   */
  function detachFromTargetEndOnly(connection) {
    const sourceEndpoint = connection?.endpoints?.[0];
    if (sourceEndpoint) sourceEndpoint.connectionsDetachable = false;
  }

  /** Draw a wire between two node ids, honouring the detach rule above. */
  function drawConnection(sourceId, targetId) {
    const sourceNode = document.getElementById(sourceId);
    const targetNode = document.getElementById(targetId);
    if (!sourceNode || !targetNode) return null;

    const connection = jsPlumbInstance.value.connect({
      source: sourceNode,
      target: targetNode,
      anchors: ['Right', 'Left'],
    });
    detachFromTargetEndOnly(connection);
    return connection;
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

  /** Detach a node from jsPlumb and drop it from the store, canvas-side only.
   *  The Assistant's edits are already committed server-side by the time the
   *  response lands, so this is pure local reconciliation — no API call. */
  function removeNodeFromCanvasState(nodeItem) {
    const nodeEl = document.getElementById(nodeItem.html_id);
    if (nodeEl) {
      jsPlumbInstance.value.removeAllEndpoints(nodeEl);
      jsPlumbInstance.value.unmanage(nodeEl);
    }
    const index = (editorStore.node_items || []).findIndex((n) => n.id === nodeItem.id);
    if (index >= 0) editorStore.node_items.splice(index, 1);
  }

  /**
   * Replays the AI Assistant's proposed edits onto the canvas.
   *
   * The Assistant edits an existing graph rather than only appending to it, so
   * a response can remove nodes and connections and reconfigure nodes in place
   * as well as add them. All of it is already persisted by the time we get
   * here; this only brings the canvas back in step, and must handle an
   * edit-only response that adds nothing at all.
   *
   * Invalid edges (port cardinality, type mismatch, etc.) are skipped silently —
   * unlike interactive drag-connect, this isn't a user action, so a rule
   * violation isn't worth a disruptive toast. Reasons are returned instead so
   * the caller can fold them into the assistant's own message/history.
   */
  async function applyAssistantGraph(nodeItems = [], connections = [], edits = {}) {
    const removedNodeIds = new Set(edits.removedNodeIds || []);
    const removedConnectionIds = new Set(edits.removedConnectionIds || []);
    const updatedItems = (edits.updatedNodeItems || []).filter(
      (item) => !isHiddenCanvasNodeItem(item),
    );

    const hasWork = nodeItems.length
      || removedNodeIds.size
      || removedConnectionIds.size
      || updatedItems.length
      || (connections || []).length;
    if (!hasWork || !jsPlumbInstance.value) {
      return { graphChanged: false, skippedConnections: [] };
    }

    const existingIds = new Set(
      (getWorkflow()?.node_items || []).map((item) => item.id),
    );

    const newItems = nodeItems.filter(
      (item) => !existingIds.has(item.id) && !isHiddenCanvasNodeItem(item),
    );

    jsPlumbInstance.value.setSuspendDrawing(true);

    // Removals first, mirroring the order the backend applied them: a rewire
    // arrives as "old wire removed" plus "new wire added", and drawing the new
    // one before dropping the old would briefly leave the target over its input
    // limit and the two wires stacked on the same anchor.
    (getWorkflow()?.connections || [])
      .filter((conn) => removedConnectionIds.has(conn.id))
      .forEach((conn) => {
        const sourceEl = document.getElementById(conn.sourceId);
        const targetEl = document.getElementById(conn.targetId);
        if (sourceEl && targetEl) {
          jsPlumbInstance.value.select({ source: sourceEl, target: targetEl }).deleteAll();
        }
        editorStore.deleteConnection(conn);
      });

    (getWorkflow()?.node_items || [])
      .filter((item) => removedNodeIds.has(item.id))
      .forEach(removeNodeFromCanvasState);

    updatedItems.forEach((item) => {
      editorStore.editNodeItem(item);
    });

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

      drawConnection(conn.sourceId, conn.targetId);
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
      drawConnection(conn.sourceId, conn.targetId);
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
      const conn = payload.connection?.connection ?? payload.connection;

      if (rejectInvalidConnection(payload.sourceId, payload.targetId)) {
        conn?.disconnect?.();
        return;
      }

      // Wires drawn by dragging arrive here rather than through drawConnection,
      // so they need the same source-end lock.
      detachFromTargetEndOnly(conn);

      api.post('api/node_editor/connection/', {
        workflow: workflowId.value,
        sourceId: payload.sourceId,
        targetId: payload.targetId,
      })
        .then((response) => {
          editorStore.addConnection(response.data);
        });
    });

    // Double-click a wire to remove it. Deleting it through jsPlumb fires
    // `connection:detach` below, which is what actually persists the removal —
    // so this deliberately does no API work of its own.
    jsPlumbInstance.value.bind(EVENT_CONNECTION_DBL_CLICK, (payload) => {
      const conn = payload?.connection ?? payload;
      if (conn) jsPlumbInstance.value.deleteConnection(conn);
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

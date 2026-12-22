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

  /** `extra.name` / `extra.formData` let the AI assistant set the label and settings. */
  async function addNodeToCanvas(node, position, extra = {}) {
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
      name: extra.name || node.name,
      html_id: node.html_id + new Date().getTime(),
      icon: node.icon,
      icon_url: node.icon_url,
      type: node.type,
      style_object: {
        left: `${position.left}px`,
        top: `${position.top}px`,
      },
      formData: extra.formData || {},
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

  /**
   * Draw and save the AI assistant's proposed change (result.change from
   * POST api/node_editor/ai_assistant/).
   *
   * create_node edits use a temporary `ref` (new_1, new_2…); once a node is
   * saved, `refs` maps that ref to its real html_id so the connect_nodes edits
   * can find it. A source/target that isn't a ref is an existing node's html_id.
   *
   * drawConnection fires jsPlumb's connection event, whose handler (in
   * initJsPlumb) checks the connection rules and POSTs the connection.
   */
  async function applyAiChange(change) {
    const edits = change?.edits || [];
    const refs = {};
    let skipped = 0;

    // 1. Create the nodes one after another (each POST must finish before the next).
    const createEdits = edits.filter((edit) => edit.action === 'create_node');
    await createEdits.reduce(async (previous, edit) => {
      await previous;
      const node = editorStore.nodes.find((nod) => nod.html_id === edit.node_type);
      const nodeItem = node && await addNodeToCanvas(
        node,
        { left: edit.position?.x ?? 40, top: edit.position?.y ?? 40 },
        { name: edit.name, formData: edit.settings },
      );
      if (nodeItem) refs[edit.ref] = nodeItem.html_id;
      else skipped += 1;
    }, Promise.resolve());

    await nextTick();

    // 2. Connect them. update_node, delete_node, disconnect_nodes: not supported yet.
    edits.filter((edit) => edit.action !== 'create_node').forEach((edit) => {
      const drawn = edit.action === 'connect_nodes' && drawConnection(
        refs[edit.source] ?? edit.source,
        refs[edit.target] ?? edit.target,
      );
      if (!drawn) skipped += 1;
    });

    if (skipped) {
      $q.notify({
        type: 'warning',
        message: `Some AI changes were skipped (${skipped}).`,
        position: 'top',
      });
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
    onDragStart,
    onDragOver,
    onDragEnter,
    onDragLeave,
    onDrop,
    addNodeToCanvas,
    applyAiChange,
    deleteNodeFromCanvas,
    duplicateNodeOnCanvas,
    executeClearWorkflowCanvas,
  };
}

import { ref, nextTick } from 'vue';
import { useQuasar } from 'quasar';
import {
  EVENT_DRAG_STOP,
  EVENT_CONNECTION,
  EVENT_CONNECTION_DETACHED,
  newInstance,
} from '@jsplumb/browser-ui';
import { useEditorStore } from 'src/stores/editor-store';
import { api } from 'src/boot/axios';

/**
 * jsPlumb canvas: endpoints, connections, drag-drop node creation, position sync.
 */
export function useJsPlumbCanvas({ workflowId, getWorkflow }) {
  const $q = useQuasar();
  const editorStore = useEditorStore();

  const jsPlumbInstance = ref(null);
  const isCanvasDragOver = ref(false);
  const dragDepth = ref(0);

  function addEndpointsToNode(nodeElement, type) {
    const js = jsPlumbInstance.value;
    if (!js || !nodeElement) return;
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

  async function applyAssistantGraph(nodeItems = [], connections = []) {
    if (!nodeItems.length || !jsPlumbInstance.value) return false;

    const existingIds = new Set(
      (getWorkflow()?.node_items || []).map((item) => item.id),
    );

    const newItems = nodeItems.filter((item) => !existingIds.has(item.id));
    if (!newItems.length) return false;

    jsPlumbInstance.value.setSuspendDrawing(true);

    newItems.forEach((item) => {
      editorStore.addNodeItem(item);
    });

    await nextTick();

    newItems.forEach((item) => {
      const nodeEl = document.getElementById(item.html_id);
      addEndpointsToNode(nodeEl, item.type);
    });

    const existingConnKeys = new Set(
      (getWorkflow()?.connections || []).map(
        (conn) => `${conn.sourceId}->${conn.targetId}`,
      ),
    );

    (connections || []).forEach((conn) => {
      const key = `${conn.sourceId}->${conn.targetId}`;
      if (existingConnKeys.has(key)) return;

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
    return true;
  }

  function initJsPlumb(container) {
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

    const workflow = getWorkflow();
    if (!workflow) return;

    jsPlumbInstance.value.setSuspendDrawing(true);

    workflow.node_items.forEach((nodeItem) => {
      const node = document.getElementById(nodeItem.html_id);
      addEndpointsToNode(node, nodeItem.type);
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
      api.post('thedataeditor/connection/', {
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
        api.delete(`thedataeditor/connection/${conn.id}/`)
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

  async function onDrop(event) {
    isCanvasDragOver.value = false;
    dragDepth.value = 0;
    const originalId = event.dataTransfer.getData('text');
    const node = editorStore.nodes.find((nod) => nod.html_id === originalId);
    if (!node || !workflowId.value) return;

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
      workflow: workflowId.value,
    };

    try {
      const response = await api.post('thedataeditor/node_item/', newNodeItem);
      const nodeItem = response.data;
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
    deleteNodeFromCanvas,
  };
}

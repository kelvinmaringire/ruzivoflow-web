/**
 * Keep the open editor in sync with background runs (Schedule + any other
 * WorkflowRun for this workflow), via ws/workflow/<id>/live/.
 *
 * Manual Play still uses the per-run socket in useWorkflowRun; this feed covers
 * scheduled runs so Get API / Inspect panels refresh without clicking Apply.
 */
import { onUnmounted, watch, toValue } from 'vue';
import { api } from 'src/boot/axios';

const PING_INTERVAL_MS = 30000;
const RECONNECT_MS = 4000;

function buildWorkflowLiveWsUrl(workflowId, httpBase) {
  const base = httpBase || 'http://127.0.0.1:8000/';
  const httpOrigin = new URL(base.endsWith('/') ? base : `${base}/`);
  const proto = httpOrigin.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${httpOrigin.host}/ws/workflow/${workflowId}/live/`;
}

/**
 * @param {{
 *   workflowId: import('vue').MaybeRefOrGetter<number|null|undefined>,
 *   onNodeDone?: (htmlId: string, nodeItemId?: number) => void,
 *   onNodeFailed?: (htmlId: string, message?: string) => void,
 *   onRunCompleted?: (status: string, errorMessage?: string, extras?: object) => void,
 *   shouldIgnoreRunId?: () => number|null|undefined,
 * }} options
 */
export function useWorkflowLive(options = {}) {
  const {
    workflowId,
    onNodeDone,
    onNodeFailed,
    onRunCompleted,
    shouldIgnoreRunId,
  } = options;

  let socket = null;
  let pingTimer = null;
  let reconnectTimer = null;
  let epoch = 0;

  function clearTimers() {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function closeSocket() {
    clearTimers();
    if (!socket) return;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
    socket = null;
  }

  function handleMessage(msg) {
    const ignoreId = shouldIgnoreRunId?.();
    if (ignoreId != null && msg.run_id != null && Number(msg.run_id) === Number(ignoreId)) {
      return;
    }

    switch (msg.type) {
      case 'node_done':
        onNodeDone?.(msg.payload?.html_id, msg.payload?.node_item_id);
        break;
      case 'node_failed':
        onNodeFailed?.(msg.payload?.html_id, msg.payload?.message);
        break;
      case 'run_completed':
        onRunCompleted?.(msg.payload?.status, msg.payload?.error_message, {
          graph_document: msg.payload?.graph_document,
          run_id: msg.run_id,
          triggered_by: msg.payload?.triggered_by,
          source: 'workflow_live',
        });
        break;
      default:
        break;
    }
  }

  function connect(id) {
    closeSocket();
    epoch += 1;
    const myEpoch = epoch;
    if (!id) return;

    let wsUrl;
    try {
      wsUrl = buildWorkflowLiveWsUrl(id, api.defaults.baseURL);
    } catch {
      return;
    }

    const ws = new WebSocket(wsUrl);
    socket = ws;

    ws.onopen = () => {
      if (myEpoch !== epoch) {
        ws.close();
        return;
      }
      pingTimer = setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ action: 'ping' }));
        }
      }, PING_INTERVAL_MS);
    };

    ws.onmessage = (event) => {
      if (myEpoch !== epoch) return;
      try {
        handleMessage(JSON.parse(event.data));
      } catch {
        // ignore
      }
    };

    ws.onclose = () => {
      if (myEpoch !== epoch) return;
      clearTimers();
      reconnectTimer = setTimeout(() => {
        if (myEpoch === epoch && toValue(workflowId)) {
          connect(toValue(workflowId));
        }
      }, RECONNECT_MS);
    };
  }

  function disconnect() {
    epoch += 1;
    closeSocket();
  }

  watch(
    () => toValue(workflowId),
    (id) => {
      if (id) connect(id);
      else disconnect();
    },
    { immediate: true },
  );

  onUnmounted(() => {
    disconnect();
  });

  return { disconnect };
}

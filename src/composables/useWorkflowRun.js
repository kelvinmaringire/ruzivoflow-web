import {
  ref, computed, onUnmounted,
} from 'vue';
import { api } from 'src/boot/axios';
import { normalizeWorkflowWsUrl } from './workflowRunHelpers';

const POLL_INTERVAL_MS = 4000;
const PING_INTERVAL_MS = 30000;

const TERMINAL_STATUSES = new Set(['success', 'failed', 'partial']);
const ACTIVE_STATUSES = new Set(['pending', 'running', 'paused']);

/**
 * Server-backed workflow run lifecycle (REST + WebSocket, poll fallback).
 */
export function useWorkflowRun(options = {}) {
  const {
    getNodeItems = () => [],
    onNodeStarted,
    onNodeDone,
    onNodeFailed,
    onNodeSkipped,
    onRunPaused,
    onRunCompleted,
    notify,
  } = options;

  const workflowRunStatus = ref('idle');
  const workflowRunningNodeName = ref('');
  const currentRunId = ref(null);
  const pauseRequested = ref(false);

  let socket = null;
  let pollTimer = null;
  let pingTimer = null;
  let runEpoch = 0;

  function nodeNameForHtmlId(htmlId) {
    if (!htmlId) return 'Node';
    const item = getNodeItems().find((n) => n.html_id === htmlId);
    return item?.name || item?.original_name || 'Node';
  }

  function clearTimers() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  }

  function closeSocket() {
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

  function resetRunState() {
    runEpoch += 1;
    clearTimers();
    closeSocket();
    currentRunId.value = null;
    pauseRequested.value = false;
  }

  function setRunningNode(htmlId) {
    workflowRunningNodeName.value = htmlId ? nodeNameForHtmlId(htmlId) : '';
  }

  function applyNodeLog(log) {
    if (!log?.html_id) return;
    if (log.status === 'success') {
      onNodeDone?.(log.html_id, log.node_item_id);
    } else if (log.status === 'failed') {
      onNodeFailed?.(log.html_id, log.message);
    }
  }

  function applyRunSnapshot(run) {
    if (!run) return;
    if (!TERMINAL_STATUSES.has(workflowRunStatus.value)) {
      workflowRunStatus.value = run.status;
    }
    pauseRequested.value = !!run.pause_requested;
    if (run.current_node_html_id) {
      setRunningNode(run.current_node_html_id);
    }
    (run.node_logs || []).forEach(applyNodeLog);
  }

  function finishRun(status, errorMessage) {
    workflowRunStatus.value = status;
    workflowRunningNodeName.value = '';
    onRunCompleted?.(status, errorMessage);
    resetRunState();
    workflowRunStatus.value = 'idle';
  }

  async function pollRunStatus(runId) {
    try {
      const { data } = await api.get(`node_editor/runs/${runId}/`);
      applyRunSnapshot(data);
      if (TERMINAL_STATUSES.has(data.status)) {
        finishRun(data.status, data.error_message);
      }
    } catch {
      // ignore transient poll errors
    }
  }

  function startPolling(runId) {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
      void pollRunStatus(runId);
    }, POLL_INTERVAL_MS);
  }

  function startPing() {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ action: 'ping' }));
      }
    }, PING_INTERVAL_MS);
  }

  function handleWsMessage(msg, epoch) {
    if (epoch !== runEpoch) return;

    switch (msg.type) {
      case 'ready':
        workflowRunStatus.value = msg.status || 'running';
        setRunningNode(msg.current_node_html_id);
        (msg.node_logs || []).forEach(applyNodeLog);
        if (msg.current_node_html_id && msg.status === 'running') {
          onNodeStarted?.(msg.current_node_html_id);
        }
        break;
      case 'pong':
        break;
      case 'run_started':
        workflowRunStatus.value = 'running';
        break;
      case 'node_started':
        workflowRunStatus.value = 'running';
        setRunningNode(msg.payload?.html_id);
        onNodeStarted?.(msg.payload?.html_id);
        break;
      case 'node_done':
        onNodeDone?.(msg.payload?.html_id, msg.payload?.node_item_id);
        break;
      case 'node_failed':
        onNodeFailed?.(msg.payload?.html_id, msg.payload?.message);
        break;
      case 'node_skipped':
        onNodeSkipped?.(msg.payload?.html_id);
        break;
      case 'run_paused':
        workflowRunStatus.value = 'paused';
        setRunningNode(msg.payload?.html_id);
        onRunPaused?.(msg.payload?.html_id);
        break;
      case 'run_completed':
        finishRun(msg.payload?.status, msg.payload?.error_message);
        break;
      case 'error':
        notify?.({
          type: 'warning',
          message: msg.message || 'Workflow run error',
          position: 'top',
        });
        break;
      default:
        break;
    }
  }

  function connectWebSocket(wsUrl, epoch) {
    closeSocket();
    const url = normalizeWorkflowWsUrl(wsUrl, api.defaults.baseURL);
    if (!url) return;

    const ws = new WebSocket(url);
    socket = ws;

    ws.onopen = () => {
      if (epoch !== runEpoch) {
        ws.close();
        return;
      }
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      startPing();
    };

    ws.onmessage = (event) => {
      try {
        handleWsMessage(JSON.parse(event.data), epoch);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onerror = () => {
      if (epoch !== runEpoch || !currentRunId.value) return;
      startPolling(currentRunId.value);
    };

    ws.onclose = () => {
      if (epoch !== runEpoch) return;
      clearTimers();
      if (ACTIVE_STATUSES.has(workflowRunStatus.value) && currentRunId.value) {
        startPolling(currentRunId.value);
      }
    };
  }

  async function startRun(workflowId, body = {}) {
    if (ACTIVE_STATUSES.has(workflowRunStatus.value)) return null;

    const epoch = runEpoch + 1;
    runEpoch = epoch;
    clearTimers();
    closeSocket();
    currentRunId.value = null;
    pauseRequested.value = false;

    try {
      const { data } = await api.post(`node_editor/${workflowId}/run/`, {
        on_failure: 'stop',
        ...body,
      });
      currentRunId.value = data.run_id;
      workflowRunStatus.value = data.status || 'pending';
      connectWebSocket(data.ws_url, epoch);
      return data;
    } catch (err) {
      resetRunState();
      workflowRunStatus.value = 'idle';
      throw err;
    }
  }

  async function pauseRun() {
    if (!currentRunId.value) return;
    try {
      const { data } = await api.post(`node_editor/runs/${currentRunId.value}/pause/`);
      pauseRequested.value = !!data.pause_requested;
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ action: 'pause' }));
      }
    } catch (err) {
      notify?.({
        type: 'negative',
        message: 'Could not pause workflow',
        position: 'top',
      });
      throw err;
    }
  }

  async function resumeRun() {
    if (!currentRunId.value) return null;
    const epoch = runEpoch;
    try {
      const { data } = await api.post(`node_editor/runs/${currentRunId.value}/resume/`, {
        on_failure: 'stop',
      });
      workflowRunStatus.value = data.status || 'pending';
      pauseRequested.value = false;
      if (data.current_node_html_id) {
        setRunningNode(data.current_node_html_id);
      }
      if (data.ws_url) {
        connectWebSocket(data.ws_url, epoch);
      }
      return data;
    } catch (err) {
      notify?.({
        type: 'negative',
        message: 'Could not resume workflow',
        position: 'top',
      });
      throw err;
    }
  }

  async function stopRun() {
    if (currentRunId.value && workflowRunStatus.value === 'running') {
      try {
        await pauseRun();
      } catch {
        // best-effort pause before disconnecting UI
      }
    }
    resetRunState();
    workflowRunStatus.value = 'idle';
    workflowRunningNodeName.value = '';
  }

  const isWorkflowRunActive = computed(
    () => ACTIVE_STATUSES.has(workflowRunStatus.value),
  );

  const workflowRunStatusLabel = computed(() => {
    if (pauseRequested.value && workflowRunStatus.value === 'running') {
      return workflowRunningNodeName.value
        ? `Pausing · ${workflowRunningNodeName.value}`
        : 'Pausing…';
    }
    if (workflowRunStatus.value === 'paused') {
      return workflowRunningNodeName.value
        ? `Paused · ${workflowRunningNodeName.value}`
        : 'Paused';
    }
    if (workflowRunStatus.value === 'pending') return 'Starting…';
    if (workflowRunningNodeName.value) {
      return `Running · ${workflowRunningNodeName.value}`;
    }
    if (workflowRunStatus.value === 'running') return 'Running…';
    return '';
  });

  onUnmounted(() => {
    resetRunState();
    workflowRunStatus.value = 'idle';
    workflowRunningNodeName.value = '';
  });

  return {
    workflowRunStatus,
    workflowRunningNodeName,
    currentRunId,
    pauseRequested,
    isWorkflowRunActive,
    workflowRunStatusLabel,
    startRun,
    pauseRun,
    resumeRun,
    stopRun,
    resetRunState,
  };
}

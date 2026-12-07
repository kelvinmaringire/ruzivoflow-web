import { computed } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useWorkflowRun } from 'src/composables/useWorkflowRun';
import { useWorkflowLive } from 'src/composables/useWorkflowLive';
import { assertWorkflowHasNoCycle } from './workflowExecutionOrder';

/**
 * Run / pause / resume / stop controls and workflow-run WebSocket integration.
 */
export function useWorkflowTransport({
  workflowId,
  getWorkflow,
  getNodeItems,
  nodeRunVisuals,
  notify,
}) {
  const $q = useQuasar();
  const editorStore = useEditorStore();
  const notifyFn = notify || ((opts) => $q.notify(opts));

  const applyNodeResult = (htmlId, nodeItemId) => {
    nodeRunVisuals.setNodeRunHighlight(htmlId, false);
    nodeRunVisuals.setNodeRunState(htmlId, 'success');
    if (nodeItemId) {
      void editorStore.fetchNodeItem(nodeItemId);
    }
  };

  const {
    workflowRunStatus,
    pauseRequested,
    isWorkflowRunActive,
    workflowRunStatusLabel,
    currentRunId,
    startRun: startWorkflowRun,
    pauseRun: pauseWorkflowRun,
    resumeRun: resumeWorkflowRun,
    stopRun: stopWorkflowRun,
  } = useWorkflowRun({
    getNodeItems,
    onNodeStarted: (htmlId) => nodeRunVisuals.setNodeRunHighlight(htmlId, true),
    onNodeDone: applyNodeResult,
    onNodeFailed: (htmlId, message) => {
      nodeRunVisuals.setNodeRunHighlight(htmlId, false);
      nodeRunVisuals.setNodeRunState(htmlId, 'failed');
      if (message) {
        notifyFn({
          type: 'negative',
          message: `Node failed: ${nodeRunVisuals.nodeNameForHtmlId(htmlId)}`,
          caption: message,
          position: 'top',
        });
      }
    },
    onNodeSkipped: (htmlId) => {
      nodeRunVisuals.setNodeRunHighlight(htmlId, false);
      nodeRunVisuals.setNodeRunState(htmlId, 'skipped');
    },
    onRunPaused: (htmlId) => {
      nodeRunVisuals.setNodeRunHighlight(htmlId, false);
      if (htmlId) nodeRunVisuals.setNodeRunState(htmlId, 'paused');
    },
    onRunCompleted: (status, errorMessage, extras = {}) => {
      nodeRunVisuals.clearWorkflowRunHighlights();
      const graphSaved = Boolean(extras?.graph_document?.document_id);
      if (status === 'success') {
        notifyFn({
          type: 'positive',
          message: graphSaved
            ? 'Workflow run finished — graph saved to documents'
            : 'Workflow run finished',
          position: 'top',
        });
      } else if (status === 'partial') {
        notifyFn({
          type: 'warning',
          message: graphSaved
            ? 'Workflow finished with skipped nodes — graph saved to documents'
            : 'Workflow finished with skipped nodes',
          position: 'top',
        });
      } else if (status === 'failed') {
        notifyFn({
          type: 'negative',
          message: 'Workflow run failed',
          caption: errorMessage || undefined,
          position: 'top',
        });
      }
    },
    notify: notifyFn,
  });

  // Schedule (and other background runs) use the same run_workflow path but need
  // a workflow-scoped socket so the open editor refreshes node data live.
  useWorkflowLive({
    workflowId,
    shouldIgnoreRunId: () => currentRunId.value,
    onNodeDone: applyNodeResult,
    onNodeFailed: (htmlId, message) => {
      nodeRunVisuals.setNodeRunState(htmlId, 'failed');
      if (message) {
        notifyFn({
          type: 'warning',
          message: `Scheduled run — node failed: ${nodeRunVisuals.nodeNameForHtmlId(htmlId)}`,
          caption: message,
          position: 'top',
        });
      }
    },
    onRunCompleted: (status, errorMessage, extras = {}) => {
      // Only ever announce runs the schedule itself kicked off — a manual Play run
      // reports its own completion above, and would otherwise double up here too
      // (this live feed sees every run on the workflow, not just background ones).
      if (extras?.triggered_by !== 'schedule') return;
      if (status === 'success') {
        notifyFn({
          type: 'positive',
          message: 'Scheduled workflow run finished',
          position: 'top',
        });
      } else if (status === 'failed') {
        notifyFn({
          type: 'negative',
          message: 'Scheduled workflow run failed',
          caption: errorMessage || undefined,
          position: 'top',
        });
      } else if (status === 'partial') {
        notifyFn({
          type: 'warning',
          message: 'Scheduled workflow finished with skipped nodes',
          position: 'top',
        });
      }
    },
  });

  const transportPanelClass = computed(() => ({
    'workflow-transport__panel--idle': workflowRunStatus.value === 'idle',
    'workflow-transport__panel--active': isWorkflowRunActive.value,
  }));

  const transportIndicatorClass = computed(() => {
    if (pauseRequested.value && workflowRunStatus.value === 'running') {
      return 'workflow-transport__indicator--pausing';
    }
    return `workflow-transport__indicator--${workflowRunStatus.value}`;
  });

  const showTransportPlay = computed(
    () => workflowRunStatus.value === 'idle' || workflowRunStatus.value === 'paused',
  );

  const transportPlayLabel = computed(
    () => (workflowRunStatus.value === 'paused' ? 'Resume' : 'Run'),
  );

  const transportPlayTooltip = computed(() => {
    if (workflowRunStatus.value === 'paused') return 'Resume from paused node';
    return 'Execute full workflow on server';
  });

  async function handleWorkflowPlay() {
    if (workflowRunStatus.value === 'running' || workflowRunStatus.value === 'pending') return;

    if (workflowRunStatus.value === 'paused') {
      try {
        await resumeWorkflowRun();
      } catch {
        // composable shows notification
      }
      return;
    }

    if (!workflowId.value) return;

    const items = getNodeItems() || [];
    if (!items.length) {
      notifyFn({ type: 'warning', message: 'Add nodes to the canvas before running.', position: 'top' });
      return;
    }

    try {
      assertWorkflowHasNoCycle(items, getWorkflow()?.connections || []);
    } catch (err) {
      notifyFn({
        type: 'negative',
        message: err?.message || 'Invalid workflow',
        position: 'top',
      });
      return;
    }

    nodeRunVisuals.clearNodeRunStates();
    nodeRunVisuals.clearWorkflowRunHighlights();

    try {
      await startWorkflowRun(workflowId.value);
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || 'Could not start workflow run';
      notifyFn({
        type: 'negative',
        message: 'Workflow run failed to start',
        caption: typeof detail === 'string' ? detail : undefined,
        position: 'top',
      });
    }
  }

  async function handleWorkflowPause() {
    if (workflowRunStatus.value !== 'running') return;
    try {
      await pauseWorkflowRun();
    } catch {
      // composable shows notification
    }
  }

  async function handleWorkflowStop() {
    await stopWorkflowRun();
    nodeRunVisuals.clearWorkflowRunHighlights();
    nodeRunVisuals.clearNodeRunStates();
  }

  return {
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
  };
}

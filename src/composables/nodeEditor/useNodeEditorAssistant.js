import { ref } from 'vue';
import { useQuasar } from 'quasar';

/** AI assistant dialog state and graph-apply orchestration. */
export function useNodeEditorAssistant({ applyAssistantGraph }) {
  const $q = useQuasar();

  const aiAssistantDialog = ref(false);
  const aiAssistantMessage = ref('');
  const aiAssistantSummary = ref('');
  const aiAssistantGraphChanged = ref(false);

  async function onAssistantResponse(data) {
    const nodeItems = data?.node_items || [];
    const connections = data?.connections || [];
    const { graphChanged, skippedConnections } = await applyAssistantGraph(nodeItems, connections);

    const summary = data?.summary || '';
    let message = data?.message || '';
    if (skippedConnections.length) {
      const details = skippedConnections.join(' ');
      message += `${message ? '\n\n' : ''}**Note:** Some suggested connections were skipped — ${details}`;
    }

    if (message) {
      aiAssistantMessage.value = message;
      aiAssistantSummary.value = summary;
      aiAssistantGraphChanged.value = graphChanged;
      aiAssistantDialog.value = true;
    }

    if (graphChanged) {
      $q.notify({
        type: 'positive',
        message: 'Workflow updated on canvas',
        caption: summary || undefined,
      });
    } else if (nodeItems.length && !graphChanged) {
      $q.notify({
        type: 'warning',
        message: 'Workflow was updated but could not be drawn on the canvas',
        caption: 'Refresh the page to see the new nodes',
        timeout: 6000,
      });
    } else if (!message) {
      $q.notify({
        type: 'positive',
        message: summary || 'AI assistant replied',
      });
    }
  }

  return {
    aiAssistantDialog,
    aiAssistantMessage,
    aiAssistantSummary,
    aiAssistantGraphChanged,
    onAssistantResponse,
  };
}

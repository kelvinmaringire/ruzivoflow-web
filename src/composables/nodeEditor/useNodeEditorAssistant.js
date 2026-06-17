import { ref } from 'vue';
import { useQuasar } from 'quasar';

/** AI assistant help dialog state and graph-apply orchestration. */
export function useNodeEditorAssistant({ applyAssistantGraph }) {
  const $q = useQuasar();

  const aiAssistantDialog = ref(false);
  const aiAssistantMessage = ref('');
  const aiAssistantSummary = ref('');
  const aiAssistantGraphChanged = ref(false);

  async function onAssistantResponse(data) {
    const graphChanged = await applyAssistantGraph(
      data?.node_items || [],
      data?.connections || [],
    );

    if (data?.mode === 'help') {
      aiAssistantMessage.value = data.message || '';
      aiAssistantSummary.value = data.summary || '';
      aiAssistantGraphChanged.value = graphChanged;
      aiAssistantDialog.value = true;

      if (graphChanged) {
        $q.notify({
          type: 'positive',
          message: 'Workflow updated from AI suggestions',
          caption: data.summary || undefined,
        });
      } else {
        $q.notify({
          type: 'positive',
          message: data.summary || 'AI assistant replied',
        });
      }
      return;
    }

    if (data?.mode === 'start' && data?.node_items?.length && !graphChanged) {
      $q.notify({
        type: 'warning',
        message: 'Workflow was created but could not be drawn on the canvas',
        caption: 'Refresh the page to see the new nodes',
        timeout: 6000,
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

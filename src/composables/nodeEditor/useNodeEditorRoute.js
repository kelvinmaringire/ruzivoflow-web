import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useEditorStore } from 'src/stores/editor-store';

/** Resolve workflow id from route param and the matching workflow graph from the store. */
export function useNodeEditorRoute() {
  const route = useRoute();
  const editorStore = useEditorStore();

  const workflowId = computed(() => {
    if (!route.params.id) return null;
    try {
      return JSON.parse(route.params.id);
    } catch {
      return null;
    }
  });

  const workflow = computed(() => {
    if (!route.params.id || !editorStore.workflow_node_items) {
      return null;
    }
    const id = workflowId.value;
    return editorStore.workflow_node_items.find((wf) => wf.id === id) || null;
  });

  return {
    route,
    workflowId,
    workflow,
  };
}

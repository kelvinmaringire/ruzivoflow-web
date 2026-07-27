/** Shared key/clear helpers for the AI Assistant prompt history (see WorkflowAiPrompt.vue). */
export function aiHistoryStorageKey(workflowId) {
  return `workflow-ai-history:${workflowId}`;
}

/** Clear Canvas wipes the workflow back to empty, so its prompt history should go with it. */
export function clearAiAssistantHistory(workflowId) {
  try {
    localStorage.removeItem(aiHistoryStorageKey(workflowId));
  } catch {
    // ignore storage errors
  }
}

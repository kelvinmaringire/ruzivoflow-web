import { extractErrorMessage } from 'src/utils/editorNodeUtils';

/**
 * Shared clear handler for node configuration panels.
 * Resets local UI state only — does not persist to the backend.
 */
export function useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState,
  buildFormPayload,
  successMessage = 'Configuration cleared',
  errorMessage = 'Failed to clear configuration',
  isBusy,
} = {}) {
  function clearConfiguration() {
    if (!nodeItem?.value) return;
    if (isBusy?.value) return;

    if (isBusy) isBusy.value = true;
    try {
      resetLocalState?.();
      if (typeof buildFormPayload === 'function') {
        nodeItem.value.formData = buildFormPayload();
      }
      $q.notify({ type: 'positive', message: successMessage });
    } catch (err) {
      $q.notify({
        type: 'negative',
        message: extractErrorMessage(err) || errorMessage,
      });
    } finally {
      if (isBusy) isBusy.value = false;
    }
  }

  return { clearConfiguration };
}

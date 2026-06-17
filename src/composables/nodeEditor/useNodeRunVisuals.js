/** DOM highlight classes for workflow run progress on canvas nodes. */
export function useNodeRunVisuals(getNodeItems) {
  function setNodeRunState(htmlId, state) {
    const el = document.getElementById(htmlId);
    if (!el) return;
    el.classList.remove('jtk-node--success', 'jtk-node--failed', 'jtk-node--skipped', 'jtk-node--paused');
    if (state) {
      el.classList.add(`jtk-node--${state}`);
    }
  }

  function clearNodeRunStates() {
    getNodeItems()?.forEach((item) => {
      setNodeRunState(item.html_id, null);
    });
  }

  function setNodeRunHighlight(htmlId, active) {
    const el = document.getElementById(htmlId);
    if (!el) return;
    el.classList.toggle('jtk-node--running', active);
  }

  function clearWorkflowRunHighlights() {
    getNodeItems()?.forEach((item) => {
      setNodeRunHighlight(item.html_id, false);
    });
  }

  function nodeNameForHtmlId(htmlId) {
    const item = getNodeItems()?.find((n) => n.html_id === htmlId);
    return item?.name || item?.original_name || 'Node';
  }

  return {
    setNodeRunState,
    clearNodeRunStates,
    setNodeRunHighlight,
    clearWorkflowRunHighlights,
    nodeNameForHtmlId,
  };
}

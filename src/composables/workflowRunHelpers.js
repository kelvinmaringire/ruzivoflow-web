/**
 * Workflow run WebSocket helpers.
 *
 * REST:
 *   POST node_editor/<workflow_id>/run/
 *   GET  node_editor/runs/<run_id>/
 *   POST node_editor/runs/<run_id>/pause/
 *   POST node_editor/runs/<run_id>/resume/
 *
 * WebSocket: ws/workflow/run/<run_id>/ (aliases documented on backend)
 */

export function httpBaseToWsOrigin(httpBase) {
  const trimmed = String(httpBase || 'http://127.0.0.1:8000/').trim();
  const withSlash = trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  const parsed = new URL(withSlash);
  parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return parsed.origin;
}

/** Align ws_url host/protocol with the configured API base (dev proxy / prod host). */
export function normalizeWorkflowWsUrl(wsUrl, httpBase) {
  if (!wsUrl) return null;
  try {
    const parsed = new URL(wsUrl);
    const httpOrigin = new URL(httpBase.endsWith('/') ? httpBase : `${httpBase}/`);
    parsed.protocol = httpOrigin.protocol === 'https:' ? 'wss:' : 'ws:';
    parsed.host = httpOrigin.host;
    return parsed.toString();
  } catch {
    return wsUrl;
  }
}

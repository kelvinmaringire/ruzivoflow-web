/**
 * Workflow run WebSocket URL helpers.
 *
 * After a successful/partial run the server upserts `{workflow_name}_graph.json`
 * (spaces → underscores, lowercased). `run_completed` may include `graph_document`.
 */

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

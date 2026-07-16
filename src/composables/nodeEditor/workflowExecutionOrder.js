/**
 * Throws if the workflow graph has a cycle (used before starting a run).
 */
export function assertWorkflowHasNoCycle(nodeItems, connections) {
  const htmlIds = new Set(nodeItems.map((n) => n.html_id));
  const inDegree = new Map();
  const adjacency = new Map();

  htmlIds.forEach((id) => {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  });

  connections.forEach((conn) => {
    if (!htmlIds.has(conn.sourceId) || !htmlIds.has(conn.targetId)) return;
    adjacency.get(conn.sourceId).push(conn.targetId);
    inDegree.set(conn.targetId, (inDegree.get(conn.targetId) || 0) + 1);
  });

  const queue = [];
  inDegree.forEach((degree, id) => {
    if (degree === 0) queue.push(id);
  });

  let visited = 0;
  while (queue.length) {
    const id = queue.shift();
    visited += 1;
    (adjacency.get(id) || []).forEach((nextId) => {
      const nextDegree = inDegree.get(nextId) - 1;
      inDegree.set(nextId, nextDegree);
      if (nextDegree === 0) queue.push(nextId);
    });
  }

  if (visited !== htmlIds.size) {
    throw new Error('Workflow has a cycle — fix connections before running.');
  }
}

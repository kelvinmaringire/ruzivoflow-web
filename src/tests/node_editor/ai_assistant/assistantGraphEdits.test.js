import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

const notify = vi.fn();

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify }),
}));

// eslint-disable-next-line import/first
import { useNodeEditorAssistant } from 'src/composables/nodeEditor/useNodeEditorAssistant';

/**
 * The contract between the assistant's HTTP response and the canvas.
 *
 * The assistant reconciles against the graph that is already on the canvas, so
 * a response can remove nodes, cut connections and reconfigure nodes in place
 * as well as add them — and an edit-only response carries no new nodes at all.
 * These are plain snake_case keys on a JSON payload with nothing to catch a
 * rename, and getting one wrong fails silently: the backend deletes the node,
 * the canvas keeps drawing it, and the two only agree again after a refresh.
 */
describe('onAssistantResponse → applyAssistantGraph', () => {
  let applyAssistantGraph;

  beforeEach(() => {
    notify.mockReset();
    applyAssistantGraph = vi.fn(
      () => Promise.resolve({ graphChanged: true, skippedConnections: [] }),
    );
  });

  const setup = () => useNodeEditorAssistant({ applyAssistantGraph });

  it('forwards every edit list the backend sends', async () => {
    const { onAssistantResponse } = setup();

    await onAssistantResponse({
      node_items: [{ id: 1 }],
      connections: [{ id: 10 }],
      updated_node_items: [{ id: 2 }],
      removed_node_ids: [3, 4],
      removed_connection_ids: [11],
      message: 'done',
    });

    expect(applyAssistantGraph).toHaveBeenCalledWith(
      [{ id: 1 }],
      [{ id: 10 }],
      {
        updatedNodeItems: [{ id: 2 }],
        removedNodeIds: [3, 4],
        removedConnectionIds: [11],
      },
    );
  });

  it('defaults every edit list when the response omits them', async () => {
    const { onAssistantResponse } = setup();

    await onAssistantResponse({ message: 'nothing to do' });

    expect(applyAssistantGraph).toHaveBeenCalledWith([], [], {
      updatedNodeItems: [],
      removedNodeIds: [],
      removedConnectionIds: [],
    });
  });

  it('passes through an edit-only response that adds no nodes', async () => {
    const { onAssistantResponse } = setup();

    await onAssistantResponse({
      node_items: [],
      connections: [],
      removed_node_ids: [7],
      message: 'Removed the duplicate reader.',
    });

    const [nodeItems, , edits] = applyAssistantGraph.mock.calls[0];
    expect(nodeItems).toEqual([]);
    expect(edits.removedNodeIds).toEqual([7]);
  });

  it('reports a failed apply when only removals were requested', async () => {
    // Previously this branch keyed off new nodes alone, so an edit-only
    // response that failed to draw said "AI assistant replied" and nothing else.
    applyAssistantGraph.mockResolvedValue({ graphChanged: false, skippedConnections: [] });
    const { onAssistantResponse } = setup();

    await onAssistantResponse({ node_items: [], removed_node_ids: [7] });

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning' }),
    );
  });

  it('surfaces the assistant message and marks the graph changed', async () => {
    const { onAssistantResponse, aiAssistantMessage, aiAssistantGraphChanged } = setup();

    await onAssistantResponse({ node_items: [{ id: 1 }], message: 'Rewired Split Data.' });

    expect(aiAssistantMessage.value).toBe('Rewired Split Data.');
    expect(aiAssistantGraphChanged.value).toBe(true);
  });

  it('appends skipped-connection reasons to the message', async () => {
    applyAssistantGraph.mockResolvedValue({
      graphChanged: true,
      skippedConnections: ['Target accepts only one incoming connection.'],
    });
    const { onAssistantResponse, aiAssistantMessage } = setup();

    await onAssistantResponse({ node_items: [{ id: 1 }], message: 'Plan applied.' });

    expect(aiAssistantMessage.value).toContain('Plan applied.');
    expect(aiAssistantMessage.value).toContain('only one incoming connection');
  });
});

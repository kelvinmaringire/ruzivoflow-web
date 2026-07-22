import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { defineComponent, h } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/' },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

class FakeWebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = FakeWebSocket.CONNECTING;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
    this.send = vi.fn();
    this.close = vi.fn(() => {
      this.readyState = FakeWebSocket.CLOSED;
    });
    FakeWebSocket.instances.push(this);
  }

  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }

  message(data) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
}
FakeWebSocket.CONNECTING = 0;
FakeWebSocket.OPEN = 1;
FakeWebSocket.CLOSING = 2;
FakeWebSocket.CLOSED = 3;
FakeWebSocket.instances = [];

function latestSocket() {
  return FakeWebSocket.instances[FakeWebSocket.instances.length - 1];
}

function withSetup(composable) {
  let result;
  const wrapper = mount(defineComponent({
    setup() {
      result = composable();
      return () => h('div');
    },
  }));
  return { result, wrapper };
}

// eslint-disable-next-line import/first
import { useWorkflowRun } from '../../composables/useWorkflowRun';

describe('useWorkflowRun', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeWebSocket);
    FakeWebSocket.instances = [];
    api.get.mockReset();
    api.post.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts a run, opens a websocket, and reflects the pending status', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 42, status: 'pending', ws_url: 'ws://127.0.0.1:8000/ws/runs/42/' },
    });
    const { result } = withSetup(() => useWorkflowRun());

    const startPromise = result.startRun('wf-1');
    await flushPromises();
    await startPromise;

    expect(api.post).toHaveBeenCalledWith('api/node_editor/wf-1/run/', { on_failure: 'stop' });
    expect(result.currentRunId.value).toBe(42);
    expect(result.workflowRunStatus.value).toBe('pending');
    expect(result.isWorkflowRunActive.value).toBe(true);
    expect(latestSocket().url).toBe('ws://127.0.0.1:8000/ws/runs/42/');
  });

  it('refuses to start a new run while one is already active', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 1, status: 'running', ws_url: 'ws://127.0.0.1:8000/ws/runs/1/' },
    });
    const { result } = withSetup(() => useWorkflowRun());

    await result.startRun('wf-1');
    await flushPromises();
    api.post.mockClear();

    const second = await result.startRun('wf-1');
    expect(second).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('resets to idle and rethrows when starting a run fails', async () => {
    api.post.mockRejectedValue(new Error('boom'));
    const { result } = withSetup(() => useWorkflowRun());

    await expect(result.startRun('wf-1')).rejects.toThrow('boom');
    expect(result.workflowRunStatus.value).toBe('idle');
    expect(result.currentRunId.value).toBeNull();
  });

  it('dispatches node lifecycle websocket messages to the provided callbacks', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 7, status: 'pending', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    const onNodeStarted = vi.fn();
    const onNodeDone = vi.fn();
    const onNodeFailed = vi.fn();
    const onNodeSkipped = vi.fn();
    const getNodeItems = () => [{ html_id: 'a', name: 'Read CSV' }];

    const { result } = withSetup(() => useWorkflowRun({
      getNodeItems, onNodeStarted, onNodeDone, onNodeFailed, onNodeSkipped,
    }));

    await result.startRun('wf-1');
    await flushPromises();
    const socket = latestSocket();
    socket.open();

    socket.message({ type: 'node_started', payload: { html_id: 'a' } });
    expect(onNodeStarted).toHaveBeenCalledWith('a');
    expect(result.workflowRunStatus.value).toBe('running');
    expect(result.workflowRunStatusLabel.value).toBe('Running · Read CSV');

    socket.message({ type: 'node_done', payload: { html_id: 'a', node_item_id: 99 } });
    expect(onNodeDone).toHaveBeenCalledWith('a', 99);

    socket.message({ type: 'node_failed', payload: { html_id: 'a', message: 'oops' } });
    expect(onNodeFailed).toHaveBeenCalledWith('a', 'oops');

    socket.message({ type: 'node_skipped', payload: { html_id: 'a' } });
    expect(onNodeSkipped).toHaveBeenCalledWith('a');
  });

  it('finishes the run and resets state on run_completed', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 7, status: 'pending', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    const onRunCompleted = vi.fn();
    const { result } = withSetup(() => useWorkflowRun({ onRunCompleted }));

    await result.startRun('wf-1');
    await flushPromises();
    const socket = latestSocket();
    socket.open();

    socket.message({
      type: 'run_completed',
      payload: { status: 'success', graph_document: { nodes: [] } },
    });

    expect(onRunCompleted).toHaveBeenCalledWith('success', undefined, { graph_document: { nodes: [] } });
    expect(result.workflowRunStatus.value).toBe('idle');
    expect(result.currentRunId.value).toBeNull();
  });

  it('falls back to polling when the websocket closes while a run is still active', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 7, status: 'pending', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    api.get.mockResolvedValue({ data: { status: 'running', node_logs: [] } });
    const { result } = withSetup(() => useWorkflowRun());

    await result.startRun('wf-1');
    await flushPromises();
    const socket = latestSocket();
    socket.open();
    socket.message({ type: 'run_started' });

    socket.onclose();
    expect(result.workflowRunStatus.value).toBe('running');

    await vi.advanceTimersByTimeAsync(4000);
    expect(api.get).toHaveBeenCalledWith('api/node_editor/runs/7/');
  });

  it('pauses a running workflow over REST and signals the socket', async () => {
    api.post.mockResolvedValueOnce({
      data: { run_id: 7, status: 'running', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    const { result } = withSetup(() => useWorkflowRun());
    await result.startRun('wf-1');
    await flushPromises();
    const socket = latestSocket();
    socket.open();

    api.post.mockResolvedValueOnce({ data: { pause_requested: true } });
    await result.pauseRun();

    expect(api.post).toHaveBeenCalledWith('api/node_editor/runs/7/pause/');
    expect(result.pauseRequested.value).toBe(true);
    expect(socket.send).toHaveBeenCalledWith(JSON.stringify({ action: 'pause' }));
  });

  it('notifies and rethrows when pausing fails', async () => {
    api.post.mockResolvedValueOnce({
      data: { run_id: 7, status: 'running', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    const notify = vi.fn();
    const { result } = withSetup(() => useWorkflowRun({ notify }));
    await result.startRun('wf-1');
    await flushPromises();

    api.post.mockRejectedValueOnce(new Error('network down'));
    await expect(result.pauseRun()).rejects.toThrow('network down');
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
  });

  it('computes the status label for paused and pausing states', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 7, status: 'running', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    const { result } = withSetup(() => useWorkflowRun());
    await result.startRun('wf-1');
    await flushPromises();
    const socket = latestSocket();
    socket.open();

    socket.message({ type: 'run_paused', payload: { html_id: null } });
    expect(result.workflowRunStatusLabel.value).toBe('Paused');
  });

  it('tears down timers and the socket on unmount', async () => {
    api.post.mockResolvedValue({
      data: { run_id: 7, status: 'pending', ws_url: 'ws://127.0.0.1:8000/ws/runs/7/' },
    });
    const { result, wrapper } = withSetup(() => useWorkflowRun());
    await result.startRun('wf-1');
    await flushPromises();
    const socket = latestSocket();
    socket.open();

    wrapper.unmount();

    expect(result.workflowRunStatus.value).toBe('idle');
    expect(socket.close).toHaveBeenCalled();
  });
});

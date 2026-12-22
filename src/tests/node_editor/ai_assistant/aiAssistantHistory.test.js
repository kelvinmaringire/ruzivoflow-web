import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';

/**
 * The AI assistant's conversation history panel (MiscellaneousData/AIAssistant.vue),
 * shown in NodeInfoDialog from the prompt's clock button. Quasar components are
 * left unregistered, so they render as inert custom elements with their slots.
 */

const notify = vi.hoisted(() => vi.fn());
const dialog = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({ get: vi.fn(), delete: vi.fn() }));

vi.mock('quasar', () => ({ useQuasar: () => ({ notify, dialog }) }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { id: '7' } }) }));
vi.mock('src/boot/axios', () => ({ api }));

// eslint-disable-next-line import/first -- the mocks above are hoisted past imports
import AIAssistant from 'src/components/Editor/MiscellaneousData/AIAssistant.vue';

const URL = 'api/node_editor/ai_assistant/history/';
const NOW = new Date().toISOString();

function turn(overrides = {}) {
  return {
    question: 'What is a workflow?',
    asked_at: NOW,
    files: [],
    answer: 'A **workflow** is a set of nodes.',
    answered_at: NOW,
    kind: 'chat',
    status: null,
    warning: null,
    edits: [],
    ...overrides,
  };
}

const BUILD_TURN = turn({
  question: 'Keep only adults and chart them',
  files: ['people.csv'],
  answer: 'Filters adults, then charts them.',
  kind: 'build',
  status: 'workflow',
  warning: 'Assumed "age" is in years.',
  edits: [
    { action: 'create_node', node: { type: 'filter', name: 'Filter' } },
    { action: 'create_node', node: { type: 'bar_chart', name: '' } },
    { action: 'connect_nodes', source: { type: 'filter', name: 'Filter' }, target: { type: 'bar_chart', name: '' } },
    { action: 'delete_node', node: { type: 'pie_chart', name: 'Old pie' } },
  ],
});

function mountPanel(props = {}) {
  return mount(AIAssistant, {
    props: { workflowId: 42, ...props },
    global: { config: { warnHandler: () => {} } },
  });
}

beforeEach(() => {
  notify.mockReset();
  dialog.mockReset();
  api.get.mockReset();
  api.delete.mockReset();
});

describe('loading', () => {
  it('asks the backend for this workflow’s history', async () => {
    api.get.mockResolvedValue({ data: { turns: [] } });
    mountPanel();
    await flushPromises();
    expect(api.get).toHaveBeenCalledWith(URL, { params: { workflow_id: 42 } });
  });

  it('falls back to the editor route’s workflow', async () => {
    api.get.mockResolvedValue({ data: { turns: [] } });
    mountPanel({ workflowId: null });
    await flushPromises();
    expect(api.get).toHaveBeenCalledWith(URL, { params: { workflow_id: 7 } });
  });

  it('explains an empty history', async () => {
    api.get.mockResolvedValue({ data: { turns: [] } });
    const wrapper = mountPanel();
    await flushPromises();
    expect(wrapper.text()).toContain('No conversation yet');
  });

  it('shows the error and retries', async () => {
    api.get.mockRejectedValueOnce({ response: { data: { detail: 'History is unavailable.' } } });
    api.get.mockResolvedValueOnce({ data: { turns: [turn()] } });
    const wrapper = mountPanel();
    await flushPromises();
    expect(wrapper.text()).toContain('History is unavailable.');

    await wrapper.find('.ai-history__retry').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('What is a workflow?');
  });

  it('reloads when the prompt reports a new answer', async () => {
    api.get.mockResolvedValue({ data: { turns: [] } });
    const wrapper = mountPanel();
    await flushPromises();
    await wrapper.setProps({ refreshKey: 1 });
    await flushPromises();
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});

describe('a conversation', () => {
  it('shows the question, the answer as formatted text, and the day', async () => {
    api.get.mockResolvedValue({ data: { turns: [turn()] } });
    const wrapper = mountPanel();
    await flushPromises();

    expect(wrapper.find('.ai-history__question').text()).toBe('What is a workflow?');
    expect(wrapper.find('.ai-history__answer').html()).toContain('<strong>workflow</strong>');
    expect(wrapper.find('.ai-history__day').text()).toBe('Today');
    expect(wrapper.find('.ai-history__outcome').exists()).toBe(false); // a plain answer has no result line
  });

  it('describes what a build turn did in plain words', async () => {
    api.get.mockResolvedValue({ data: { turns: [BUILD_TURN] } });
    const wrapper = mountPanel();
    await flushPromises();

    expect(wrapper.find('.ai-history__outcome').text()).toBe('Added 2 steps to your canvas');
    expect(wrapper.findAll('.ai-history__step').map((s) => s.text())).toEqual(['Filter', 'Bar Chart']);
    expect(wrapper.find('.ai-history__changes').text()).toBe('Removed Old pie');
    expect(wrapper.find('.ai-history__warning').text()).toContain('Assumed "age" is in years.');
    expect(wrapper.find('.ai-history__file').text()).toContain('people.csv');
  });

  it('says when the assistant asked a question or could not help', async () => {
    api.get.mockResolvedValue({
      data: {
        turns: [
          turn({ kind: 'build', status: 'clarify' }),
          turn({ kind: 'build', status: 'unsupported' }),
        ],
      },
    });
    const wrapper = mountPanel();
    await flushPromises();
    expect(wrapper.findAll('.ai-history__outcome').map((o) => o.text())).toEqual([
      'Asked you a question', 'Couldn’t do this one',
    ]);
  });

  it('shows turns saved before times were kept under "Earlier"', async () => {
    api.get.mockResolvedValue({ data: { turns: [turn({ asked_at: null, answered_at: null })] } });
    const wrapper = mountPanel();
    await flushPromises();
    expect(wrapper.find('.ai-history__day').text()).toBe('Earlier');
  });

  it('never renders HTML from an answer', async () => {
    api.get.mockResolvedValue({ data: { turns: [turn({ answer: '<img src=x onerror=alert(1)> hi' })] } });
    const wrapper = mountPanel();
    await flushPromises();
    const answer = wrapper.find('.ai-history__answer');
    expect(answer.find('img').exists()).toBe(false);
    expect(answer.text()).toContain('<img');
  });
});

describe('actions', () => {
  it('"Ask again" hands the question to the prompt', async () => {
    api.get.mockResolvedValue({ data: { turns: [turn()] } });
    const wrapper = mountPanel();
    await flushPromises();
    await wrapper.find('.ai-history__ask-again').trigger('click');
    expect(wrapper.emitted('ask-again')).toEqual([['What is a workflow?']]);
  });

  it('hides "Ask again" when the plan has no assistant', async () => {
    api.get.mockResolvedValue({ data: { turns: [turn()] } });
    const wrapper = mountPanel({ allowAskAgain: false });
    await flushPromises();
    expect(wrapper.find('.ai-history__ask-again').exists()).toBe(false);
  });

  it('clears the history only after the user confirms', async () => {
    api.get.mockResolvedValue({ data: { turns: [turn()] } });
    api.delete.mockResolvedValue({});
    const handlers = {};
    const chain = {
      onOk: (fn) => { handlers.ok = fn; return chain; },
      onCancel: () => chain,
      onDismiss: () => chain,
    };
    dialog.mockReturnValue(chain);

    const wrapper = mountPanel();
    await flushPromises();
    const cleared = wrapper.vm.clearConfiguration();
    expect(api.delete).not.toHaveBeenCalled();

    await handlers.ok();
    await cleared;
    await flushPromises();
    expect(api.delete).toHaveBeenCalledWith(URL, { params: { workflow_id: 42 } });
    expect(wrapper.text()).toContain('No conversation yet');
    expect(wrapper.emitted('cleared')).toHaveLength(1);
  });

  it('does not ask to clear an empty history', async () => {
    api.get.mockResolvedValue({ data: { turns: [] } });
    const wrapper = mountPanel();
    await flushPromises();
    await wrapper.vm.clearConfiguration();
    expect(dialog).not.toHaveBeenCalled();
  });
});

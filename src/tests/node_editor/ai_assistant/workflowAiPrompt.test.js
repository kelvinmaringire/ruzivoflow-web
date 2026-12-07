import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { reactive, nextTick } from 'vue';

/**
 * The workflow AI prompt box. A prompt here builds nodes on the user's canvas,
 * so the guards in front of the request are the substance: too-short prompts
 * waste a paid model call, a signed-out send would 401 silently, and a plan
 * without the assistant must not reach the endpoint at all.
 *
 * Mounted rather than unit-tested because the behaviour worth pinning lives in
 * lifecycle and watchers — the prompt is restored from localStorage on mount
 * and re-persisted on every keystroke, and losing a half-written prompt on a
 * page reload is the kind of bug that only shows up once the component is
 * actually mounted.
 *
 * Quasar components are left unregistered so they render as inert custom
 * elements: slot content (the real <textarea>) still renders and click
 * listeners still fire, which shallow mounting would hide.
 */

const notify = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({
  defaults: { baseURL: 'http://127.0.0.1:8000/' },
  get: vi.fn(),
  post: vi.fn(),
}));
/** Filled in beforeEach — the mock factories below read through this lazily. */
const stores = vi.hoisted(() => ({ auth: null, content: null, pricing: null }));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify }),
  date: { formatDate: (value) => `formatted(${value})` },
}));
vi.mock('src/boot/axios', () => ({ api }));
vi.mock('src/stores/auth-store', () => ({ useAuthStore: () => stores.auth }));
vi.mock('src/stores/contentapi-store', () => ({ useContentapiStore: () => stores.content }));
vi.mock('src/stores/pricing-store', () => ({ usePricingStore: () => stores.pricing }));

// eslint-disable-next-line import/first -- the mocks above are hoisted past imports
import WorkflowAiPrompt from 'src/components/Editor/WorkflowAiPrompt.vue';

const WORKFLOW_ID = 42;
const PROMPT_KEY = `workflow-ai-prompt:${WORKFLOW_ID}`;
const HISTORY_KEY = `workflow-ai-history:${WORKFLOW_ID}`;

/** Comfortably over the 20-character minimum. */
const VALID_PROMPT = 'Read sales.csv and chart revenue by region';
const DOCUMENTS_COLLECTION_ID = 4;

function doc(id, title = `doc-${id}`) {
  return {
    id,
    title,
    file: `/media/documents/${title}.csv`,
    uploaded_by_user: 1,
    collection: DOCUMENTS_COLLECTION_ID,
  };
}

function mountPrompt({ disabled = false, token = { access: 'access-token' } } = {}) {
  stores.auth = reactive({ token, userId: 1 });
  stores.content = reactive({
    documents: [],
    fetchDocuments: vi.fn().mockResolvedValue(undefined),
  });
  stores.pricing = reactive({
    workflowAiPromptDisabled: disabled,
    fetchPlans: vi.fn().mockResolvedValue(undefined),
    fetchMyEntitlements: vi.fn().mockResolvedValue(undefined),
  });

  return mount(WorkflowAiPrompt, {
    props: { workflowId: WORKFLOW_ID },
    global: {
      config: { warnHandler: () => {} },
      stubs: { DocumentFilePickerList: true },
    },
  });
}

/** Let onMounted's fire-and-forget promises settle. */
async function settle() {
  await nextTick();
  await Promise.resolve();
  await Promise.resolve();
  await nextTick();
}

beforeEach(() => {
  window.localStorage.clear();
  notify.mockClear();
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockResolvedValue({ data: { status: 'none' } });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('mounting', () => {
  it('renders an enabled prompt box', () => {
    const wrapper = mountPrompt();
    const textarea = wrapper.find('textarea');

    expect(textarea.exists()).toBe(true);
    expect(textarea.attributes('disabled')).toBeUndefined();
    expect(textarea.attributes('placeholder')).toBe('Describe what you want…');
  });

  it('caps the prompt at the maximum length in the markup', () => {
    const wrapper = mountPrompt();
    expect(wrapper.find('textarea').attributes('maxlength')).toBe('2000');
  });

  it('restores a half-written prompt from the last session', async () => {
    window.localStorage.setItem(PROMPT_KEY, 'a prompt I was still writing');
    const wrapper = mountPrompt();
    await nextTick();

    expect(wrapper.vm.prompt).toBe('a prompt I was still writing');
    expect(wrapper.find('textarea').element.value).toBe('a prompt I was still writing');
  });

  it('restores prompt history', async () => {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify([{
      id: '1', prompt: 'older', message: '', createdAt: '2026-06-01T07:00:00Z',
    }]));
    const wrapper = mountPrompt();
    await nextTick();

    expect(wrapper.vm.history).toHaveLength(1);
  });

  it('survives corrupt stored history', async () => {
    window.localStorage.setItem(HISTORY_KEY, 'not json');
    const wrapper = mountPrompt();
    await nextTick();

    expect(wrapper.vm.history).toEqual([]);
  });

  it('loads the plan entitlements that gate the assistant', async () => {
    const wrapper = mountPrompt();
    await settle();

    expect(stores.pricing.fetchPlans).toHaveBeenCalled();
    expect(stores.pricing.fetchMyEntitlements).toHaveBeenCalled();
    expect(wrapper.vm.aiPromptDisabled).toBe(false);
  });

  it('does not call the assistant endpoint while signed out', async () => {
    mountPrompt({ token: null });
    await settle();

    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('the plan gate', () => {
  it('disables the textarea and says why', () => {
    const wrapper = mountPrompt({ disabled: true });
    const textarea = wrapper.find('textarea');

    expect(textarea.attributes('disabled')).toBeDefined();
    expect(textarea.attributes('placeholder')).toBe('AI assistant is disabled for your plan…');
  });

  it('never lets a send through', async () => {
    const wrapper = mountPrompt({ disabled: true });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    expect(wrapper.vm.canSend).toBe(false);
    await wrapper.vm.handleSend();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('does not open the documents picker', () => {
    const wrapper = mountPrompt({ disabled: true });
    wrapper.vm.openDocumentsDialog();
    expect(wrapper.vm.showDocumentsDialog).toBe(false);
  });

  it('does not show the focus highlight', async () => {
    const wrapper = mountPrompt({ disabled: true });
    wrapper.vm.onFocus();
    await nextTick();

    expect(wrapper.vm.focused).toBe(false);
    expect(wrapper.find('.ai-prompt-shell--disabled').exists()).toBe(true);
  });

  it('swallows keystrokes', () => {
    const wrapper = mountPrompt({ disabled: true });
    const event = { key: 'a', shiftKey: false, preventDefault: vi.fn() };

    wrapper.vm.onKeydown(event);

    expect(event.preventDefault).toHaveBeenCalled();
  });
});

describe('send guards', () => {
  it('will not send a prompt that is too short to act on', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'too short';
    await nextTick();

    expect(wrapper.vm.canSend).toBe(false);
    await wrapper.vm.handleSend();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('counts trimmed characters, so whitespace does not unlock send', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = `   ${'a'.repeat(19)}   `;
    await nextTick();

    expect(wrapper.vm.promptCharCount).toBe(19);
    expect(wrapper.vm.canSend).toBe(false);
  });

  it('unlocks send at the minimum length', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'a'.repeat(20);
    await nextTick();

    expect(wrapper.vm.canSend).toBe(true);
  });

  it('shows the character countdown until the prompt is long enough', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'short';
    await nextTick();

    expect(wrapper.find('.ai-prompt-min-hint').text()).toBe('5/20');
  });

  it('refuses to send while signed out and says so', async () => {
    const wrapper = mountPrompt({ token: null });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(api.post).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith({
      type: 'negative',
      message: 'You must be logged in to use the AI assistant',
    });
  });

  it('will not fire a second request while one is in flight', async () => {
    const wrapper = mountPrompt();
    api.post.mockReturnValue(new Promise(() => {}));
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    void wrapper.vm.handleSend();
    await nextTick();
    await wrapper.vm.handleSend();

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.canSend).toBe(false);
  });
});

describe('sending', () => {
  it('posts the trimmed prompt to the workflow assistant endpoint', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: { message: 'done' } });
    wrapper.vm.prompt = `  ${VALID_PROMPT}  `;
    await nextTick();

    await wrapper.vm.handleSend();

    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`api/node_editor/${WORKFLOW_ID}/assistant/`);
    expect(body).toEqual({ prompt: VALID_PROMPT, document_ids: [] });
    expect(config.headers.Authorization).toBe('Bearer access-token');
  });

  it('sends the attached document ids', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: {} });
    wrapper.vm.attachedDocuments = [doc(7), doc(9)];
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(api.post.mock.calls[0][1].document_ids).toEqual([7, 9]);
  });

  it('hands the response to the canvas', async () => {
    const wrapper = mountPrompt();
    const data = { message: 'Created 3 nodes', node_items: [{ id: 1 }] };
    api.post.mockResolvedValue({ data });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.emitted('assistant-response')).toHaveLength(1);
    expect(wrapper.emitted('assistant-response')[0][0]).toEqual(data);
  });

  it('clears attachments once they have been turned into nodes', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: { node_items: [{ id: 1 }] } });
    wrapper.vm.attachedDocuments = [doc(7)];
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.vm.attachedDocuments).toEqual([]);
  });

  it('keeps attachments when the assistant built nothing', async () => {
    /** The user will likely retry with the same file rather than reattach it. */
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: { message: 'I need more detail' } });
    wrapper.vm.attachedDocuments = [doc(7)];
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.vm.attachedDocuments).toHaveLength(1);
  });

  it('reports a failure with the reason the server gave', async () => {
    const wrapper = mountPrompt();
    api.post.mockRejectedValue({ response: { data: { detail: 'Prompt was rejected' } } });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(notify).toHaveBeenCalledWith({
      type: 'negative',
      message: 'Failed to send prompt',
      caption: 'Prompt was rejected',
    });
  });

  it('falls back to the transport error when the server explained nothing', async () => {
    const wrapper = mountPrompt();
    api.post.mockRejectedValue(new Error('Network Error'));
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(notify.mock.calls[0][0].caption).toBe('Network Error');
  });

  it('emits nothing and re-enables send after a failure', async () => {
    const wrapper = mountPrompt();
    api.post.mockRejectedValue(new Error('Network Error'));
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.emitted('assistant-response')).toBeUndefined();
    expect(wrapper.vm.sending).toBe(false);
    expect(wrapper.vm.canSend).toBe(true);
  });

  it('sends when the send button is clicked', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: {} });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.find('.ai-prompt-send').trigger('click');
    await nextTick();

    expect(api.post).toHaveBeenCalledTimes(1);
  });
});

describe('keyboard', () => {
  it('Enter sends', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: {} });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    const event = { key: 'Enter', shiftKey: false, preventDefault: vi.fn() };
    wrapper.vm.onKeydown(event);
    await nextTick();

    expect(event.preventDefault).toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('Shift+Enter writes a newline instead of sending', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    const event = { key: 'Enter', shiftKey: true, preventDefault: vi.fn() };
    wrapper.vm.onKeydown(event);
    await nextTick();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('Enter on a too-short prompt does nothing', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'short';
    await nextTick();

    wrapper.vm.onKeydown({ key: 'Enter', shiftKey: false, preventDefault: vi.fn() });
    await nextTick();

    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('prompt persistence', () => {
  it('saves every edit so a reload does not lose the prompt', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'work in progress';
    await nextTick();

    expect(window.localStorage.getItem(PROMPT_KEY)).toBe('work in progress');
  });

  it('keeps each workflow\'s prompt separate', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'for workflow 42';
    await nextTick();

    expect(window.localStorage.getItem('workflow-ai-prompt:99')).toBeNull();
  });

  it('keeps typing working when storage refuses writes', async () => {
    const wrapper = mountPrompt();
    vi.spyOn(window.localStorage, 'setItem')
      .mockImplementation(() => { throw new Error('storage disabled'); });

    wrapper.vm.prompt = 'still typing';
    await nextTick();

    expect(wrapper.vm.prompt).toBe('still typing');
  });
});

describe('history', () => {
  it('records the prompt and reply after a send', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: { message: 'Created 3 nodes', summary: 'a summary' } });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.vm.history).toHaveLength(1);
    expect(wrapper.vm.history[0]).toMatchObject({
      prompt: VALID_PROMPT,
      message: 'Created 3 nodes',
      summary: 'a summary',
    });
  });

  it('persists history so it survives a reload', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: { message: 'done' } });
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    const stored = JSON.parse(window.localStorage.getItem(HISTORY_KEY));
    expect(stored).toHaveLength(1);
    expect(stored[0].prompt).toBe(VALID_PROMPT);
  });

  it('records nothing when the send failed', async () => {
    const wrapper = mountPrompt();
    api.post.mockRejectedValue(new Error('Network Error'));
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.vm.history).toEqual([]);
  });

  it('shows the newest prompt first', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.history = [
      { id: '1', prompt: 'first', createdAt: '2026-06-01T07:00:00Z' },
      { id: '2', prompt: 'second', createdAt: '2026-06-02T07:00:00Z' },
    ];
    await nextTick();

    expect(wrapper.vm.orderedHistory.map((h) => h.prompt)).toEqual(['second', 'first']);
  });

  it('drops the oldest entries past the cap', async () => {
    const wrapper = mountPrompt();
    api.post.mockResolvedValue({ data: { message: 'done' } });
    wrapper.vm.history = Array.from({ length: 100 }, (_, i) => ({
      id: `${i}`, prompt: `prompt ${i}`, createdAt: '2026-06-01T07:00:00Z',
    }));
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.vm.handleSend();

    expect(wrapper.vm.history).toHaveLength(100);
    expect(wrapper.vm.history[0].prompt).toBe('prompt 1');
    expect(wrapper.vm.history[99].prompt).toBe(VALID_PROMPT);
  });

  it('sanitizes a stored reply before it is rendered', () => {
    const wrapper = mountPrompt();
    const html = wrapper.vm.renderHistoryMessage('<script>alert(1)</script>');
    expect(html).not.toContain('<script');
  });

  it('renders markdown in a stored reply', () => {
    const wrapper = mountPrompt();
    expect(wrapper.vm.renderHistoryMessage('# Plan')).toContain('<h1>Plan</h1>');
  });

  it('formats timestamps and tolerates a missing one', () => {
    const wrapper = mountPrompt();
    expect(wrapper.vm.formatHistoryDate('2026-06-01T07:00:00Z'))
      .toBe('formatted(2026-06-01T07:00:00Z)');
    expect(wrapper.vm.formatHistoryDate(null)).toBe('');
  });

  it('offers the history dialog only once there is history', async () => {
    const wrapper = mountPrompt();
    expect(wrapper.find('.ai-prompt-history').attributes('disable')).toBe('true');

    wrapper.vm.history = [{ id: '1', prompt: 'a', createdAt: '2026-06-01T07:00:00Z' }];
    await nextTick();

    expect(wrapper.find('.ai-prompt-history').attributes('disable')).toBe('false');
  });
});

describe('attachments', () => {
  it('shows a chip per attached document', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.attachedDocuments = [doc(7, 'sales'), doc(9, 'regions')];
    await nextTick();

    expect(wrapper.findAll('.ai-prompt-attachment-chip')).toHaveLength(2);
    expect(wrapper.text()).toContain('sales');
  });

  it('removes one attachment without disturbing the others', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.attachedDocuments = [doc(7), doc(9)];
    await nextTick();

    wrapper.vm.removeAttachment(7);
    await nextTick();

    expect(wrapper.vm.attachedDocuments.map((d) => d.id)).toEqual([9]);
  });

  it('keeps at most three documents on a prompt', () => {
    const wrapper = mountPrompt();
    wrapper.vm.dialogSelection = [doc(1), doc(2), doc(3), doc(4), doc(5)];

    wrapper.vm.confirmAttachments();

    expect(wrapper.vm.attachedDocuments.map((d) => d.id)).toEqual([1, 2, 3]);
  });

  it('copies the selection so later dialog edits do not leak in', () => {
    const wrapper = mountPrompt();
    const selected = doc(1);
    wrapper.vm.dialogSelection = [selected];

    wrapper.vm.confirmAttachments();
    selected.title = 'renamed in the dialog';

    expect(wrapper.vm.attachedDocuments[0].title).toBe('doc-1');
  });

  it('seeds the picker with what is already attached', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.attachedDocuments = [doc(7)];
    await nextTick();

    wrapper.vm.openDocumentsDialog();
    await nextTick();

    expect(wrapper.vm.showDocumentsDialog).toBe(true);
    expect(wrapper.vm.dialogSelection.map((d) => d.id)).toEqual([7]);
    expect(stores.content.fetchDocuments).toHaveBeenCalled();
  });

  it('lists only this user\'s files from the data collection', async () => {
    const wrapper = mountPrompt();
    stores.content.documents = [
      doc(1, 'mine'),
      { ...doc(2, 'someone-elses'), uploaded_by_user: 999 },
      { ...doc(3, 'wrong-collection'), collection: 1 },
    ];
    await nextTick();

    expect(wrapper.vm.userDocuments.map((d) => d.id)).toEqual([1]);
  });

  it('reports a failed document load', async () => {
    const wrapper = mountPrompt();
    stores.content.fetchDocuments = vi.fn().mockRejectedValue(new Error('nope'));

    await wrapper.vm.refreshDocuments();

    expect(notify).toHaveBeenCalledWith({
      type: 'negative', message: 'Failed to load documents',
    });
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('restoring a saved assistant session', () => {
  it('restores the prompt the backend had saved', async () => {
    api.get.mockResolvedValue({ data: { status: 'saved', prompt: 'saved on the server' } });
    const wrapper = mountPrompt();
    await settle();

    expect(api.get).toHaveBeenCalledWith(
      `api/node_editor/${WORKFLOW_ID}/assistant/`,
      { headers: { Authorization: 'Bearer access-token' } },
    );
    expect(wrapper.vm.prompt).toBe('saved on the server');
  });

  it('reattaches the saved document', async () => {
    api.get.mockResolvedValue({ data: { status: 'saved', prompt: 'x', file_id: 7 } });
    const wrapper = mountPrompt();
    stores.content.fetchDocuments = vi.fn().mockImplementation(() => {
      stores.content.documents = [doc(7, 'sales')];
      return Promise.resolve();
    });
    await settle();

    expect(wrapper.vm.attachedDocuments.map((d) => d.id)).toEqual([7]);
  });

  it('ignores a response with nothing saved', async () => {
    api.get.mockResolvedValue({ data: { status: 'none', prompt: 'ignore me' } });
    const wrapper = mountPrompt();
    await settle();

    expect(wrapper.vm.prompt).toBe('');
  });

  it('keeps the locally restored prompt when the request fails', async () => {
    window.localStorage.setItem(PROMPT_KEY, 'local draft');
    api.get.mockRejectedValue(new Error('Network Error'));
    const wrapper = mountPrompt();
    await settle();

    expect(wrapper.vm.prompt).toBe('local draft');
    expect(notify).not.toHaveBeenCalled();
  });
});

describe('teardown', () => {
  it('stops listening for window resizes when unmounted', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const wrapper = mountPrompt();

    wrapper.unmount();

    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  });
});

import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { reactive, nextTick } from 'vue';

/**
 * The workflow AI prompt box. The assistant backend was removed (it will be
 * rebuilt on LangChain), so this component is UI only: a textarea with
 * attachments, length guards and a plan gate. Send emits `submit` and must
 * never talk to the server itself.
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

  it('loads the plan entitlements that gate the prompt', async () => {
    const wrapper = mountPrompt();
    await settle();

    expect(stores.pricing.fetchPlans).toHaveBeenCalled();
    expect(stores.pricing.fetchMyEntitlements).toHaveBeenCalled();
    expect(wrapper.vm.aiPromptDisabled).toBe(false);
  });

  it('makes no API call of its own on mount', async () => {
    mountPrompt();
    await settle();

    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('offers the conversation history, which opens the history dialog', async () => {
    const wrapper = mountPrompt();
    const button = wrapper.find('.ai-prompt-history');
    expect(button.exists()).toBe(true);
    expect(button.attributes('aria-label')).toBe('Conversation history');

    await button.trigger('click');
    expect(wrapper.vm.showHistory).toBe(true);
  });

  it('puts an "ask again" question back in the box without sending it', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.askAgain('Chart revenue by region for each quarter');
    await nextTick();

    expect(wrapper.vm.prompt).toBe('Chart revenue by region for each quarter');
    expect(api.post).not.toHaveBeenCalled();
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
    wrapper.vm.handleSend();
    expect(wrapper.emitted('submit')).toBeUndefined();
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
    wrapper.vm.handleSend();
    expect(wrapper.emitted('submit')).toBeUndefined();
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
});

describe('sending', () => {
  it('emits the trimmed prompt and attached document ids without calling the API', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.attachedDocuments = [doc(7), doc(9)];
    wrapper.vm.prompt = `  ${VALID_PROMPT}  `;
    await nextTick();

    wrapper.vm.handleSend();

    expect(wrapper.emitted('submit')).toEqual([[{ prompt: VALID_PROMPT, documentIds: [7, 9] }]]);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('sends when the send button is clicked', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    await wrapper.find('.ai-prompt-send').trigger('click');

    expect(wrapper.emitted('submit')).toHaveLength(1);
  });
});

describe('keyboard', () => {
  it('Enter sends', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    const event = { key: 'Enter', shiftKey: false, preventDefault: vi.fn() };
    wrapper.vm.onKeydown(event);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(wrapper.emitted('submit')).toHaveLength(1);
  });

  it('Shift+Enter writes a newline instead of sending', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = VALID_PROMPT;
    await nextTick();

    const event = { key: 'Enter', shiftKey: true, preventDefault: vi.fn() };
    wrapper.vm.onKeydown(event);

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(wrapper.emitted('submit')).toBeUndefined();
  });

  it('Enter on a too-short prompt does nothing', async () => {
    const wrapper = mountPrompt();
    wrapper.vm.prompt = 'short';
    await nextTick();

    wrapper.vm.onKeydown({ key: 'Enter', shiftKey: false, preventDefault: vi.fn() });

    expect(wrapper.emitted('submit')).toBeUndefined();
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

describe('teardown', () => {
  it('stops listening for window resizes when unmounted', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const wrapper = mountPrompt();

    wrapper.unmount();

    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  });
});

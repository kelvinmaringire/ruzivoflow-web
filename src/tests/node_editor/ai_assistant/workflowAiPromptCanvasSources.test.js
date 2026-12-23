import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { reactive, nextTick } from 'vue';

/**
 * The AI prompt can send without an attachment when a read node on the canvas
 * already loads a file: the backend picks those files up from the workflow.
 */

const notify = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({
  defaults: { baseURL: 'http://127.0.0.1:8000/' },
  get: vi.fn(),
  post: vi.fn(),
}));
const stores = vi.hoisted(() => ({ auth: null, content: null, pricing: null }));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify }),
  date: { formatDate: (value) => value },
}));
vi.mock('src/boot/axios', () => ({ api }));
vi.mock('src/stores/auth-store', () => ({ useAuthStore: () => stores.auth }));
vi.mock('src/stores/contentapi-store', () => ({ useContentapiStore: () => stores.content }));
vi.mock('src/stores/pricing-store', () => ({ usePricingStore: () => stores.pricing }));

// eslint-disable-next-line import/first -- the mocks above are hoisted past imports
import WorkflowAiPrompt from 'src/components/Editor/WorkflowAiPrompt.vue';

const WORKFLOW_ID = 42;
const VALID_PROMPT = 'Keep only the customers older than 18';

function readNode(originalId, fileId, name = 'Read CSV') {
  return {
    id: fileId ?? 0,
    original_id: originalId,
    original_name: name,
    name,
    formData: { file_id: fileId },
  };
}

function mountPrompt(nodeItems = [], documents = []) {
  stores.auth = reactive({ token: { access: 't' }, userId: 1 });
  stores.content = reactive({ documents, fetchDocuments: vi.fn().mockResolvedValue(undefined) });
  stores.pricing = reactive({
    workflowAiPromptDisabled: false,
    fetchPlans: vi.fn().mockResolvedValue(undefined),
    fetchMyEntitlements: vi.fn().mockResolvedValue(undefined),
  });
  return mount(WorkflowAiPrompt, {
    props: { workflowId: WORKFLOW_ID, nodeItems },
    global: { config: { warnHandler: () => {} }, stubs: { DocumentFilePickerList: true } },
  });
}

beforeEach(() => {
  const store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  });
  notify.mockClear();
  api.post.mockReset();
});

describe('canvas source data', () => {
  it('cannot send without an attachment or a read node with a file', async () => {
    const wrapper = mountPrompt([readNode('read_csv', null), readNode('filter', 7, 'Filter')]);
    await wrapper.find('textarea').setValue(VALID_PROMPT);
    expect(wrapper.vm.canSend).toBe(false);
    expect(wrapper.text()).toContain('Attach a file');
  });

  it('sends with no attachment when a read node loads a file', async () => {
    api.post.mockResolvedValue({
      data: { answer: 'ok', result: { status: 'workflow', message: 'ok', change: { edits: [] } } },
    });
    const wrapper = mountPrompt([readNode('read_csv', '7')], [{ id: 7, title: 'people.csv' }]);
    await wrapper.find('textarea').setValue(VALID_PROMPT);

    expect(wrapper.vm.canSend).toBe(true);
    expect(wrapper.text()).toContain('people.csv');
    expect(wrapper.text()).not.toContain('Attach a file');

    await wrapper.vm.handleSend();
    expect(api.post).toHaveBeenCalledWith('api/node_editor/ai_assistant/', {
      message: VALID_PROMPT, file_ids: [], workflow_id: WORKFLOW_ID,
    });
    expect(wrapper.emitted('apply-change')).toHaveLength(1);
  });

  it('sends when a source node without a file, such as Read SQL, has loaded a table', async () => {
    const readSql = {
      id: 5, type: 'sourceAnchor', original_id: 'read_sql', name: 'Read SQL', formData: {},
    };
    const nodeItems = reactive([{ ...readSql, response_data: null }]);
    const wrapper = mountPrompt(nodeItems);
    await wrapper.find('textarea').setValue(VALID_PROMPT);
    expect(wrapper.vm.canSend).toBe(false);

    nodeItems[0].response_data = { pipeline_status: 'error', error: 'SQL query failed' };
    await nextTick();
    expect(wrapper.vm.canSend).toBe(false);

    nodeItems[0].response_data = { parquet_file_id: 9 };
    await nextTick();
    expect(wrapper.vm.canSend).toBe(true);
    expect(wrapper.text()).toContain('Read SQL');
  });

  it('shows each canvas file once and not again when it is also attached', async () => {
    const wrapper = mountPrompt([
      readNode('read_csv', 7), readNode('read_csv', 7), readNode('read_excel', 8, 'Read Excel'),
    ]);
    expect(wrapper.vm.canvasSources.map((s) => s.fileId)).toEqual([7, 8]);

    wrapper.vm.attachedDocuments.push({ id: 8, title: 'sales.xlsx', file: 'sales.xlsx' });
    await nextTick();
    expect(wrapper.vm.extraCanvasSources.map((s) => s.fileId)).toEqual([7]);
  });

  it('loads document titles for the chips when none are loaded', () => {
    mountPrompt([readNode('text_loader', 3, 'Text Loader')]);
    expect(stores.content.fetchDocuments).toHaveBeenCalled();
  });
});

import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, ref, nextTick } from 'vue';

/**
 * The Save Code dialog exports a workflow as runnable Python/notebook files.
 * The tests concentrate on what the user ends up with: the export name that
 * becomes the filename, which artifacts the download table offers (a row with
 * no URL is a broken link), and the auth guard on download — the files are
 * served from the API, so a signed-out download would silently fetch nothing.
 */

const notify = vi.hoisted(() => vi.fn());
const dialog = vi.hoisted(() => vi.fn(() => ({ onOk: vi.fn() })));
const api = vi.hoisted(() => ({
  defaults: { baseURL: 'http://127.0.0.1:8000/' },
  get: vi.fn(),
}));
const store = vi.hoisted(() => ({
  fetchWorkflowSaveCode: vi.fn(),
  saveWorkflowCode: vi.fn(),
  deleteWorkflowSaveCode: vi.fn(),
}));
const authStore = vi.hoisted(() => ({ token: null }));

vi.mock('quasar', () => ({ useQuasar: () => ({ notify, dialog }) }));
vi.mock('src/boot/axios', () => ({ api }));
vi.mock('src/stores/editor-store', () => ({ useEditorStore: () => store }));
vi.mock('src/stores/auth-store', () => ({ useAuthStore: () => authStore }));

// eslint-disable-next-line import/first -- the mocks above are hoisted past imports
import { useSaveCode } from 'src/composables/useSaveCode';

const WORKFLOW_ID = 42;

const COMPLETE_PAYLOAD = {
  status: 'complete',
  export_format: 'both',
  python_file_url: '/media/documents/sales.py',
  notebook_file_url: '/media/documents/sales.ipynb',
  filenames: { python: 'sales.py', notebook: 'sales.ipynb' },
  execution_order: ['read1', 'filter1'],
  graph: { nodes: [{ id: 'read1' }, { id: 'filter1' }], edges: [{ source: 'read1' }] },
  dependencies: { requirements: ['pandas', 'scikit-learn'] },
  metadata: { exported_at: '2026-06-01T07:00:00Z' },
};

function mountComposable(options = {}) {
  let saveCode;
  const wrapper = mount(defineComponent({
    setup() {
      saveCode = useSaveCode({
        workflowId: WORKFLOW_ID,
        workflowName: 'Sales Report',
        ...options,
      });
      return () => null;
    },
  }));
  return { sc: saveCode, wrapper };
}

beforeEach(() => {
  notify.mockClear();
  dialog.mockClear();
  api.get.mockReset();
  store.fetchWorkflowSaveCode.mockReset();
  store.saveWorkflowCode.mockReset();
  store.deleteWorkflowSaveCode.mockReset();
  authStore.token = null;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('export name', () => {
  it('defaults to a filename-safe form of the workflow name', () => {
    const { sc } = mountComposable();
    expect(sc.exportName.value).toBe('Sales_Report');
  });

  it('replaces characters that cannot go in a filename', () => {
    const { sc } = mountComposable({ workflowName: 'Q1/Q2: report!' });
    expect(sc.exportName.value).toBe('Q1_Q2_report');
  });

  it('falls back to the workflow id when there is no name', () => {
    const { sc } = mountComposable({ workflowName: '' });
    expect(sc.exportName.value).toBe(`workflow_${WORKFLOW_ID}`);
  });

  it('follows a renamed workflow while the user has not typed their own', async () => {
    const workflowName = ref('First Name');
    const { sc } = mountComposable({ workflowName });

    workflowName.value = 'Second Name';
    await nextTick();

    expect(sc.exportName.value).toBe('Second_Name');
  });

  it('keeps a name the user typed when the workflow is renamed', async () => {
    const workflowName = ref('First Name');
    const { sc } = mountComposable({ workflowName });

    sc.exportName.value = 'my_export';
    workflowName.value = 'Second Name';
    await nextTick();

    expect(sc.exportName.value).toBe('my_export');
  });
});

describe('derived state', () => {
  it('reports nothing exported yet', () => {
    const { sc } = mountComposable();
    expect(sc.hasPriorExport.value).toBe(false);
    expect(sc.filesRows.value).toEqual([]);
    expect(sc.executionOrder.value).toEqual([]);
    expect(sc.statusMeta.value.label).toBe('Empty');
  });

  it('lists only artifacts that actually have a URL', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = {
      status: 'complete',
      python_file_url: '/media/documents/sales.py',
      filenames: { python: 'sales.py' },
    };
    await nextTick();

    expect(sc.filesRows.value).toEqual([
      { kind: 'Python (.py)', url: '/media/documents/sales.py', filename: 'sales.py' },
    ]);
  });

  it('falls back to a default filename when the server named none', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = { status: 'complete', notebook_file_url: '/media/n.ipynb' };
    await nextTick();

    expect(sc.filesRows.value[0].filename).toBe('workflow.ipynb');
  });

  it('summarizes a completed export', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = COMPLETE_PAYLOAD;
    await nextTick();

    expect(sc.hasPriorExport.value).toBe(true);
    expect(sc.statusMeta.value).toEqual({ label: 'Complete', color: 'positive' });
    expect(sc.filesRows.value).toHaveLength(2);
    expect(sc.executionOrder.value).toEqual(['read1', 'filter1']);
    expect(sc.graphStats.value).toEqual({ nodes: 2, edges: 1 });
    expect(sc.requirementsText.value).toBe('pandas, scikit-learn');
    expect(sc.exportFormatLabel.value).toBe('Python + Notebook');
  });

  it('shows a dash rather than blank for missing detail', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = { status: 'preview' };
    await nextTick();

    expect(sc.requirementsText.value).toBe('—');
    expect(sc.exportedAtLabel.value).toBe('—');
    expect(sc.graphStats.value).toEqual({ nodes: 0, edges: 0 });
  });

  it('labels an unrecognised status rather than hiding it', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = { status: 'exploded' };
    await nextTick();

    expect(sc.statusMeta.value).toEqual({ label: 'exploded', color: 'warning' });
  });

  it('treats generated code alone as something worth deleting', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = { status: 'other', generated_code: 'import pandas' };
    await nextTick();

    expect(sc.hasPriorExport.value).toBe(true);
  });
});

describe('run button label', () => {
  it('offers an export or a preview on a first run', async () => {
    const { sc } = mountComposable();
    expect(sc.runButtonLabel.value).toBe('Export code');

    sc.executeExport.value = false;
    await nextTick();
    expect(sc.runButtonLabel.value).toBe('Generate preview');
  });

  it('offers a rerun once something has been exported', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = COMPLETE_PAYLOAD;
    await nextTick();
    expect(sc.runButtonLabel.value).toBe('Rerun export');

    sc.executeExport.value = false;
    await nextTick();
    expect(sc.runButtonLabel.value).toBe('Rerun preview');
  });
});

describe('handleRun', () => {
  it('sends the chosen format, mode and name', async () => {
    store.saveWorkflowCode.mockResolvedValue({ status: 'complete' });
    const { sc } = mountComposable();
    sc.exportFormat.value = 'py';
    sc.executeExport.value = false;
    sc.exportName.value = '  my_export  ';

    await sc.handleRun();

    expect(store.saveWorkflowCode).toHaveBeenCalledWith(WORKFLOW_ID, {
      export_format: 'py',
      execute_export: false,
      export_name: 'my_export',
    });
  });

  it('falls back to the default name when the field is emptied', async () => {
    store.saveWorkflowCode.mockResolvedValue({ status: 'complete' });
    const { sc } = mountComposable();
    sc.exportName.value = '   ';

    await sc.handleRun();

    expect(store.saveWorkflowCode.mock.calls[0][1].export_name).toBe('Sales_Report');
  });

  it('confirms a completed export', async () => {
    store.saveWorkflowCode.mockResolvedValue({ status: 'complete' });
    const { sc } = mountComposable();

    await sc.handleRun();

    expect(notify).toHaveBeenCalledWith({ type: 'positive', message: 'Code export completed' });
  });

  it('confirms a preview separately', async () => {
    store.saveWorkflowCode.mockResolvedValue({ status: 'preview' });
    const { sc } = mountComposable();

    await sc.handleRun();

    expect(notify).toHaveBeenCalledWith({ type: 'positive', message: 'Code preview generated' });
  });

  it('surfaces the reason the server gave', async () => {
    store.saveWorkflowCode.mockRejectedValue({
      response: { data: { detail: 'Workflow has no nodes' } },
    });
    const { sc } = mountComposable();

    await sc.handleRun();

    expect(notify).toHaveBeenCalledWith({
      type: 'negative', message: 'Workflow has no nodes',
    });
  });

  it('clears the running flag even when the export fails', async () => {
    store.saveWorkflowCode.mockRejectedValue(new Error('network'));
    const { sc } = mountComposable();

    await sc.handleRun();

    expect(sc.running.value).toBe(false);
  });

  it('adopts the form the server echoed back', async () => {
    store.saveWorkflowCode.mockResolvedValue({
      status: 'complete',
      form_data: { export_format: 'ipynb', execute_export: false, export_name: 'server_name' },
    });
    const { sc } = mountComposable();

    await sc.handleRun();

    expect(sc.exportFormat.value).toBe('ipynb');
    expect(sc.executeExport.value).toBe(false);
    expect(sc.exportName.value).toBe('server_name');
  });
});

describe('handleDownload', () => {
  const row = { kind: 'Python (.py)', url: '/media/documents/sales.py', filename: 'sales.py' };

  it('refuses to download while signed out', async () => {
    const { sc } = mountComposable();

    await sc.handleDownload(row);

    expect(api.get).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith({
      type: 'negative', message: 'You must be logged in to download exports',
    });
  });

  it('fetches the file as a blob with the bearer token', async () => {
    authStore.token = { access: 'access-token' };
    api.get.mockResolvedValue({ data: new Blob(['print(1)']) });
    const { sc } = mountComposable();

    await sc.handleDownload(row);

    const [url, config] = api.get.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:8000/media/documents/sales.py');
    expect(config.responseType).toBe('blob');
    expect(config.headers.Authorization).toBe('Bearer access-token');
  });

  it('leaves an absolute URL alone', async () => {
    authStore.token = { access: 'access-token' };
    api.get.mockResolvedValue({ data: new Blob(['x']) });
    const { sc } = mountComposable();

    await sc.handleDownload({ ...row, url: 'https://cdn.example.com/sales.py' });

    expect(api.get.mock.calls[0][0]).toBe('https://cdn.example.com/sales.py');
  });

  it('ignores a row with no file behind it', async () => {
    authStore.token = { access: 'access-token' };
    const { sc } = mountComposable();

    await sc.handleDownload({ kind: 'Python (.py)', url: null });

    expect(api.get).not.toHaveBeenCalled();
  });

  it('reports a failed download and stops the spinner', async () => {
    authStore.token = { access: 'access-token' };
    api.get.mockRejectedValue(new Error('404 Not Found'));
    const { sc } = mountComposable();

    await sc.handleDownload(row);

    expect(notify).toHaveBeenCalledWith({ type: 'negative', message: '404 Not Found' });
    expect(sc.downloadingKind.value).toBeNull();
  });
});

describe('handleClear', () => {
  it('just resets the form when nothing has been exported', () => {
    const { sc } = mountComposable();
    sc.exportFormat.value = 'py';

    sc.handleClear();

    expect(dialog).not.toHaveBeenCalled();
    expect(sc.exportFormat.value).toBe('both');
  });

  it('asks before deleting real artifacts', async () => {
    const { sc } = mountComposable();
    sc.responseData.value = COMPLETE_PAYLOAD;
    await nextTick();

    sc.handleClear();

    expect(dialog).toHaveBeenCalled();
    expect(store.deleteWorkflowSaveCode).not.toHaveBeenCalled();
  });

  it('does nothing while an export is already running', async () => {
    store.saveWorkflowCode.mockReturnValue(new Promise(() => {}));
    const { sc } = mountComposable();
    void sc.handleRun();
    await nextTick();

    sc.handleClear();

    expect(dialog).not.toHaveBeenCalled();
  });
});

describe('loading saved state', () => {
  it('hydrates from the stored export when the dialog opens', async () => {
    store.fetchWorkflowSaveCode.mockResolvedValue(COMPLETE_PAYLOAD);
    const open = ref(false);
    const { sc } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await Promise.resolve();
    await nextTick();

    expect(store.fetchWorkflowSaveCode).toHaveBeenCalledWith(WORKFLOW_ID);
    expect(sc.responseData.value).toEqual(COMPLETE_PAYLOAD);
  });

  it('treats an empty payload as nothing exported', async () => {
    store.fetchWorkflowSaveCode.mockResolvedValue({ status: 'empty' });
    const open = ref(false);
    const { sc } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await Promise.resolve();
    await nextTick();

    expect(sc.responseData.value).toBeNull();
    expect(sc.hasPriorExport.value).toBe(false);
  });

  it('reports a failed load without leaving the dialog blank', async () => {
    store.fetchWorkflowSaveCode.mockRejectedValue(new Error('Network Error'));
    const open = ref(false);
    const { sc } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await Promise.resolve();
    await nextTick();

    expect(notify).toHaveBeenCalledWith({ type: 'negative', message: 'Network Error' });
    expect(sc.exportName.value).toBe('Sales_Report');
  });
});

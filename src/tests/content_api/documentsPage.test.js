import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import DocumentsPage from 'src/pages/Dashboard/Files/DocumentsPage.vue';

/**
 * The Documents page, mounted against the real content store with only axios
 * mocked. The list it renders is not what the API returned: it is narrowed to
 * the signed-in user's own uploads in the editor collection and re-sorted
 * newest-first, because the table's own sort cannot do it (see the comment on
 * filteredDocuments in the page).
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const notify = vi.fn();
vi.mock('quasar', () => ({
  useQuasar: () => ({ notify, screen: { lt: {} } }),
  useMeta: () => {},
  date: { formatDate: (value) => String(value ?? '') },
}));

/**
 * The JWT hands back a string id; the page is expected to coerce it. `token`
 * is here because the content store reads `token.access` to set the upload's
 * Authorization header itself.
 */
vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({ userId: '7', token: { access: 'access-token' } }),
}));

const downloadDocument = vi.fn();
vi.mock('src/utils/documentDownload', () => ({
  downloadDocument: (...args) => downloadDocument(...args),
}));

const EDITOR_COLLECTION = 4;

/** Mirrors the shape of a row from /api/content_api/documents/. */
function doc(overrides) {
  return {
    id: 1,
    title: 'sales',
    file: 'media/documents/sales.csv',
    file_url: 'http://api.test/media/documents/sales.csv',
    file_size: 2048,
    collection: EDITOR_COLLECTION,
    uploaded_by_user: 7,
    created_at: '2026-02-01T10:00:00Z',
    ...overrides,
  };
}

const QTableStub = {
  props: ['rows', 'selected', 'pagination', 'filter', 'loading'],
  emits: ['update:selected', 'update:pagination'],
  template: '<div class="table-stub" :data-titles="rows.map((r) => r.title).join(\',\')" />',
};

const QUploaderStub = {
  emits: ['added'],
  template: '<div class="uploader-stub" />',
  methods: { reset() {} },
};

const QInputStub = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template: '<input class="search-stub" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">',
};

const QCheckboxStub = {
  props: ['modelValue', 'indeterminate', 'disable'],
  emits: ['update:modelValue'],
  template: '<button class="checkbox-stub" :data-checked="String(modelValue)" :data-indeterminate="String(indeterminate)" @click="$emit(\'update:modelValue\', !modelValue)"><slot /></button>',
};

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      QPage: { template: '<div><slot /></div>' },
      QSlideTransition: { template: '<div><slot /></div>' },
      QCard: { template: '<div><slot /></div>' },
      QCardSection: { template: '<div><slot /></div>' },
      QCardActions: { template: '<div><slot /></div>' },
      QDialog: { props: ['modelValue'], template: '<div v-if="modelValue" class="dialog-stub"><slot /></div>' },
      QBtn: {
        props: ['label'],
        emits: ['click'],
        template: '<button :data-label="label" @click="$emit(\'click\')">{{ label }}<slot /></button>',
      },
      QTable: QTableStub,
      QUploader: QUploaderStub,
      QInput: QInputStub,
      QCheckbox: QCheckboxStub,
      QIcon: true,
      QTooltip: true,
    },
    directives: { 'close-popup': {} },
    config: { warnHandler: () => {} },
  },
};

async function mountPage(documents = []) {
  api.get.mockResolvedValue({ data: documents });
  const wrapper = mount(DocumentsPage, MOUNT_OPTIONS);
  await flushPromises();
  return wrapper;
}

/** What the table is actually asked to render. */
function tableTitles(wrapper) {
  const attr = wrapper.find('.table-stub').attributes('data-titles');
  return attr ? attr.split(',') : [];
}

function button(wrapper, label) {
  return wrapper.findAll('button').find((b) => b.attributes('data-label') === label);
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.delete.mockReset();
  api.delete.mockResolvedValue({});
  notify.mockReset();
  downloadDocument.mockReset();
  setActivePinia(createPinia());
});

describe('loading', () => {
  it('fetches the documents on mount', async () => {
    await mountPage([]);

    expect(api.get).toHaveBeenCalledWith('api/content_api/documents/');
  });

  it('says so when the refresh fails', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));

    mount(DocumentsPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'negative',
      message: 'Failed to refresh documents',
    }));
  });
});

describe('which documents are listed', () => {
  it('lists your own uploads in the editor collection', async () => {
    const wrapper = await mountPage([doc({ id: 1, title: 'mine' })]);

    expect(tableTitles(wrapper)).toEqual(['mine']);
  });

  it('hides another user\'s uploads', async () => {
    const wrapper = await mountPage([
      doc({ id: 1, title: 'mine' }),
      doc({ id: 2, title: 'theirs', uploaded_by_user: 99 }),
    ]);

    expect(tableTitles(wrapper)).toEqual(['mine']);
  });

  it('hides the shared sample datasets, which live in another collection', async () => {
    const wrapper = await mountPage([
      doc({ id: 1, title: 'mine' }),
      doc({ id: 2, title: 'sample', collection: 9 }),
    ]);

    expect(tableTitles(wrapper)).toEqual(['mine']);
  });

  it('lists the newest upload first', async () => {
    const wrapper = await mountPage([
      doc({ id: 1, title: 'older', created_at: '2026-01-01T10:00:00Z' }),
      doc({ id: 2, title: 'newest', created_at: '2026-03-01T10:00:00Z' }),
      doc({ id: 3, title: 'middle', created_at: '2026-02-01T10:00:00Z' }),
    ]);

    expect(tableTitles(wrapper)).toEqual(['newest', 'middle', 'older']);
  });

  it('breaks a timestamp tie by id, so the newer row still wins', async () => {
    const sameMoment = '2026-02-01T10:00:00Z';
    const wrapper = await mountPage([
      doc({ id: 5, title: 'first', created_at: sameMoment }),
      doc({ id: 9, title: 'second', created_at: sameMoment }),
    ]);

    expect(tableTitles(wrapper)).toEqual(['second', 'first']);
  });

  it('sorts a document with no timestamp to the bottom', async () => {
    const wrapper = await mountPage([
      doc({ id: 1, title: 'undated', created_at: null }),
      doc({ id: 2, title: 'dated', created_at: '2026-01-01T10:00:00Z' }),
    ]);

    expect(tableTitles(wrapper)).toEqual(['dated', 'undated']);
  });

  it('counts what it is showing', async () => {
    const wrapper = await mountPage([
      doc({ id: 1, title: 'mine' }),
      doc({ id: 2, title: 'also-mine' }),
      doc({ id: 3, title: 'theirs', uploaded_by_user: 99 }),
    ]);

    expect(wrapper.find('.docs-list__count').text()).toBe('2');
  });
});

describe('empty state', () => {
  it('opens the uploader and leads with it when there is nothing yet', async () => {
    const wrapper = await mountPage([]);

    expect(wrapper.find('.docs-list').exists()).toBe(false);
    expect(wrapper.find('.docs-upload').isVisible()).toBe(true);
    expect(wrapper.find('.docs-header__lead').text()).toContain('Upload CSV, Excel, or JSON files');
  });

  it('collapses the uploader once documents exist', async () => {
    const wrapper = await mountPage([doc({ title: 'mine' })]);

    expect(wrapper.find('.docs-upload').isVisible()).toBe(false);
    expect(wrapper.find('.docs-header__lead').text()).toContain('Your uploaded files');
  });

  it('opens the uploader on request and keeps it open', async () => {
    const wrapper = await mountPage([doc({ title: 'mine' })]);

    await button(wrapper, 'Upload files').trigger('click');

    expect(wrapper.find('.docs-upload').isVisible()).toBe(true);
  });

  it('hides it again on request', async () => {
    const wrapper = await mountPage([doc({ title: 'mine' })]);
    await button(wrapper, 'Upload files').trigger('click');

    await button(wrapper, 'Hide upload').trigger('click');

    expect(wrapper.find('.docs-upload').isVisible()).toBe(false);
  });
});

describe('uploading', () => {
  const file = new File(['a,b\n1,2\n'], 'new.csv', { type: 'text/csv' });

  it('sends the files to the editor collection and reloads the list', async () => {
    const wrapper = await mountPage([]);
    api.post.mockResolvedValue({ data: [doc({ id: 2, title: 'new' })] });
    api.get.mockResolvedValue({ data: [doc({ id: 2, title: 'new' })] });

    await wrapper.findComponent(QUploaderStub).vm.$emit('added', [file]);
    await flushPromises();

    const body = api.post.mock.calls[0][1];
    expect(body.get('collection')).toBe(String(EDITOR_COLLECTION));
    expect(body.getAll('file')).toHaveLength(1);
    expect(tableTitles(wrapper)).toEqual(['new']);
  });

  it('confirms how many files landed', async () => {
    const wrapper = await mountPage([]);
    api.post.mockResolvedValue({ data: [doc({ id: 2 }), doc({ id: 3 })] });

    await wrapper.findComponent(QUploaderStub).vm.$emit('added', [file, file]);
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'positive',
      message: '2 document(s) uploaded successfully',
    }));
  });

  it('names the files the API rejected', async () => {
    const wrapper = await mountPage([]);
    api.post.mockResolvedValue({
      data: {
        created: [doc({ id: 2 })],
        errors: [{ file: 'bad.exe', errors: { file: ['Too long.'] } }],
      },
    });

    await wrapper.findComponent(QUploaderStub).vm.$emit('added', [file, file]);
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'warning',
      message: '1 file(s) failed to upload',
      caption: 'bad.exe',
    }));
  });

  it('reports a failed upload without clearing the list', async () => {
    const wrapper = await mountPage([doc({ id: 1, title: 'mine' })]);
    api.post.mockRejectedValue({ response: { status: 500 } });

    await wrapper.findComponent(QUploaderStub).vm.$emit('added', [file]);
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'negative',
      message: 'Upload failed. Please contact the administrator.',
    }));
    expect(tableTitles(wrapper)).toEqual(['mine']);
  });

  it('ignores an empty selection', async () => {
    const wrapper = await mountPage([]);

    await wrapper.findComponent(QUploaderStub).vm.$emit('added', []);
    await flushPromises();

    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('selecting and deleting', () => {
  async function mountWithSelection(documents, selected) {
    const wrapper = await mountPage(documents);
    await wrapper.findComponent(QTableStub).vm.$emit('update:selected', selected);
    await flushPromises();
    return wrapper;
  }

  it('keeps the delete button inert until something is selected', async () => {
    const wrapper = await mountPage([doc({ id: 1, title: 'mine' })]);

    await button(wrapper, 'Delete selected').trigger('click');

    expect(wrapper.find('.dialog-stub').exists()).toBe(false);
  });

  it('counts the selection', async () => {
    const rows = [doc({ id: 1, title: 'a' }), doc({ id: 2, title: 'b' })];
    const wrapper = await mountWithSelection(rows, rows);

    expect(wrapper.find('.docs-list__selected').text()).toContain('2 selected');
  });

  it('asks for confirmation before deleting', async () => {
    const rows = [doc({ id: 1, title: 'a' })];
    const wrapper = await mountWithSelection(rows, rows);

    await button(wrapper, 'Delete selected').trigger('click');

    expect(wrapper.find('.dialog-stub').text()).toContain('Confirm deletion');
  });

  it('deletes each selected document and clears the selection', async () => {
    const rows = [doc({ id: 1, title: 'a' }), doc({ id: 2, title: 'b' })];
    const wrapper = await mountWithSelection(rows, rows);
    await button(wrapper, 'Delete selected').trigger('click');

    await button(wrapper, 'Delete').trigger('click');
    await flushPromises();

    expect(api.delete).toHaveBeenCalledWith('api/content_api/documents/1/');
    expect(api.delete).toHaveBeenCalledWith('api/content_api/documents/2/');
    expect(wrapper.find('.docs-list__selected').exists()).toBe(false);
    expect(wrapper.find('.dialog-stub').exists()).toBe(false);
  });

  it('reports success as soon as the requests are dispatched', async () => {
    /**
     * The store's deleteDocuments does not await its per-id requests (see the
     * pinned case in contentapiStore.test.js), so this success notice is fired
     * before the server has confirmed anything. Pinned here so fixing the
     * store surfaces this page as a caller that needs re-checking.
     */
    const rows = [doc({ id: 1, title: 'a' })];
    const wrapper = await mountWithSelection(rows, rows);
    await button(wrapper, 'Delete selected').trigger('click');

    await button(wrapper, 'Delete').trigger('click');

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'positive',
      message: 'Documents deleted successfully',
    }));
  });

  it('selects and clears a whole page from the header checkbox', async () => {
    const rows = [doc({ id: 1, title: 'a' }), doc({ id: 2, title: 'b' })];
    const wrapper = await mountPage(rows);
    const pageCheckbox = wrapper.find('.docs-select-page');

    await pageCheckbox.trigger('click');
    await flushPromises();
    expect(wrapper.find('.docs-list__selected').text()).toContain('2 selected');

    await wrapper.find('.docs-select-page').trigger('click');
    await flushPromises();
    expect(wrapper.find('.docs-list__selected').exists()).toBe(false);
  });

  it('shows the header checkbox as indeterminate for a partial selection', async () => {
    const rows = [doc({ id: 1, title: 'a' }), doc({ id: 2, title: 'b' })];
    const wrapper = await mountWithSelection(rows, [rows[0]]);

    const pageCheckbox = wrapper.find('.docs-select-page');
    expect(pageCheckbox.attributes('data-checked')).toBe('false');
    expect(pageCheckbox.attributes('data-indeterminate')).toBe('true');
  });

  it('shows it as checked once the whole page is selected', async () => {
    const rows = [doc({ id: 1, title: 'a' }), doc({ id: 2, title: 'b' })];
    const wrapper = await mountWithSelection(rows, rows);

    const pageCheckbox = wrapper.find('.docs-select-page');
    expect(pageCheckbox.attributes('data-checked')).toBe('true');
    expect(pageCheckbox.attributes('data-indeterminate')).toBe('false');
  });
});

describe('downloading', () => {
  it('reports a download failure to the user', async () => {
    const wrapper = await mountPage([doc({ id: 1, title: 'mine' })]);
    downloadDocument.mockRejectedValue(new Error('File is not available for download.'));

    await wrapper.vm.handleDownload(doc({ id: 1 }));

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
  });
});

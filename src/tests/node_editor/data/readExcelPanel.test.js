import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import ReadExcel from 'src/components/Editor/DataManipulation/ReadExcel.vue';
import { useEditorStore } from 'src/stores/editor-store';
import { useContentapiStore } from 'src/stores/contentapi-store';

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify: vi.fn() }),
  date: { formatDate: (value) => value },
}));

vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({ userId: 1, token: { access: 'test' } }),
}));

const NODE_ITEM_ID = 42;
const workbook = (id) => ({
  id, title: `book${id}`, file: `/media/book${id}.xlsx`, collection: 4, uploaded_by_user: 1,
});

async function mountPanel() {
  const editorStore = useEditorStore();
  editorStore.node_items = [{
    id: NODE_ITEM_ID,
    formData: { file_id: 7, sheet_name: 'Notes' },
    response_data: { sheet_names: ['Sales', 'Notes'], sheet_name: 'Notes' },
  }];
  const contentStore = useContentapiStore();
  contentStore.fetchDocuments = vi.fn(async () => {
    contentStore.documents = [workbook(7), workbook(8)];
  });

  const wrapper = mount(ReadExcel, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { renderStubDefaultSlot: true, config: { warnHandler: () => {} } },
  });
  await flushPromises();
  return wrapper;
}

const sheetOf = (wrapper) => wrapper.find('q-select').attributes('modelvalue');

describe('ReadExcel panel sheet selection', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('keeps the saved sheet when the saved file is restored', async () => {
    const wrapper = await mountPanel();

    expect(sheetOf(wrapper)).toBe('Notes');
  });

  it('clears the sheet when a different file is picked', async () => {
    const wrapper = await mountPanel();

    wrapper.findComponent({ name: 'DocumentFilePickerList' }).vm.$emit('confirm', workbook(8));
    await flushPromises();

    expect(sheetOf(wrapper)).toBeFalsy();
  });
});

import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import TextLoader from 'src/components/Editor/TextAI/TextLoader.vue';
import { useEditorStore } from 'src/stores/editor-store';
import { useContentapiStore } from 'src/stores/contentapi-store';

/**
 * The Text Loader panel.
 *
 * Its own logic is the payload it sends and the documents it will offer: which
 * files count as loadable, which split settings actually travel with a save,
 * and what the panel says before the backend has a chance to clamp a bad chunk
 * size. Extraction itself lives in the backend node and is tested there.
 */

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(() => Promise.resolve({ data: [] })),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { lt: {} } }),
  useMeta: () => {},
  date: { formatDate: () => '' },
}));

// The panel only needs the signed-in user's id (to filter Documents) and a
// bearer token for the uploader. Standing the real store in would drag in its
// JWT/localStorage bootstrap, which has nothing to do with this panel.
vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({ userId: 7, token: { access: 'access-token' } }),
}));

const NODE_ITEM_ID = 42;
const USER_ID = 7;
const DOCUMENTS_COLLECTION_ID = 4;

/** A Documents row as contentapi-store holds it. */
function doc({
  id, file, collection = DOCUMENTS_COLLECTION_ID, uploadedBy = USER_ID,
}) {
  return {
    id,
    title: file,
    file: `/media/documents/${file}`,
    collection,
    uploaded_by_user: uploadedBy,
    file_size: 1024,
    created_at: '2026-01-01T00:00:00Z',
  };
}

function mountPanel({ formData = {}, responseData = null, documents = [] } = {}) {
  const editorStore = useEditorStore();
  editorStore.node_items = [{
    id: NODE_ITEM_ID,
    html_id: 'textloader1',
    workflow: 1,
    name: 'Text Loader',
    formData,
    response_data: responseData,
  }];
  editorStore.editNodeItemFormData = vi.fn(() => Promise.resolve());

  const contentapiStore = useContentapiStore();
  contentapiStore.documents = documents;
  contentapiStore.fetchDocuments = vi.fn(() => Promise.resolve());

  return mount(TextLoader, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('which documents can be loaded', () => {
  it('offers text, markdown, PDF and Word files', () => {
    const wrapper = mountPanel({
      documents: [
        doc({ id: 1, file: 'notes.txt' }),
        doc({ id: 2, file: 'readme.md' }),
        doc({ id: 3, file: 'contract.pdf' }),
        doc({ id: 4, file: 'memo.docx' }),
      ],
    });

    expect(wrapper.vm.textFiles.map((f) => f.id)).toEqual([1, 2, 3, 4]);
  });

  it('leaves out formats the node cannot read', () => {
    const wrapper = mountPanel({
      documents: [
        doc({ id: 1, file: 'sales.csv' }),
        doc({ id: 2, file: 'book.xlsx' }),
        doc({ id: 3, file: 'notes.txt' }),
      ],
    });

    expect(wrapper.vm.textFiles.map((f) => f.id)).toEqual([3]);
  });

  it('leaves out other people\'s files and other collections', () => {
    const wrapper = mountPanel({
      documents: [
        doc({ id: 1, file: 'theirs.pdf', uploadedBy: 99 }),
        doc({ id: 2, file: 'elsewhere.pdf', collection: 2 }),
        doc({ id: 3, file: 'mine.pdf' }),
      ],
    });

    expect(wrapper.vm.textFiles.map((f) => f.id)).toEqual([3]);
  });
});

describe('the payload sent on apply', () => {
  it('carries the split settings', () => {
    const wrapper = mountPanel({ documents: [doc({ id: 1, file: 'notes.txt' })] });
    wrapper.vm.formData.file_id = 1;
    wrapper.vm.formData.split_mode = 'paragraph';

    const payload = wrapper.vm.buildFormPayload();

    expect(payload).toMatchObject({
      file_id: 1,
      node_item_id: NODE_ITEM_ID,
      split_mode: 'paragraph',
      strip_whitespace: true,
      drop_empty_segments: true,
    });
  });

  it('leaves the chunk numbers out of every other mode', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.split_mode = 'page';
    wrapper.vm.formData.chunk_size = 4000;

    const payload = wrapper.vm.buildFormPayload();

    expect(payload.chunk_size).toBeUndefined();
    expect(payload.chunk_overlap).toBeUndefined();
  });

  it('sends the chunk numbers when chunking is the mode', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.split_mode = 'chunk';
    wrapper.vm.formData.chunk_size = 2000;
    wrapper.vm.formData.chunk_overlap = 250;

    const payload = wrapper.vm.buildFormPayload();

    expect(payload.chunk_size).toBe(2000);
    expect(payload.chunk_overlap).toBe(250);
  });

  it('falls back to the defaults when the chunk fields were emptied', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.split_mode = 'chunk';
    wrapper.vm.formData.chunk_size = null;
    wrapper.vm.formData.chunk_overlap = null;

    const payload = wrapper.vm.buildFormPayload();

    expect(payload.chunk_size).toBe(1000);
    expect(payload.chunk_overlap).toBe(100);
  });

  it('keeps a zero overlap rather than treating it as unset', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.split_mode = 'chunk';
    wrapper.vm.formData.chunk_overlap = 0;

    expect(wrapper.vm.buildFormPayload().chunk_overlap).toBe(0);
  });
});

describe('reopening a configured node', () => {
  it('restores the saved settings', () => {
    const wrapper = mountPanel({
      formData: {
        file_id: 12,
        split_mode: 'chunk',
        chunk_size: 750,
        chunk_overlap: 50,
        strip_whitespace: false,
        drop_empty_segments: false,
      },
      documents: [doc({ id: 12, file: 'contract.pdf' })],
    });

    expect(wrapper.vm.formData).toMatchObject({
      file_id: 12,
      split_mode: 'chunk',
      chunk_size: 750,
      chunk_overlap: 50,
      strip_whitespace: false,
      drop_empty_segments: false,
    });
  });

  it('selects the saved file in the picker', () => {
    const wrapper = mountPanel({
      formData: { file_id: 12 },
      documents: [doc({ id: 12, file: 'contract.pdf' })],
    });

    expect(wrapper.vm.selectedFile?.id).toBe(12);
    expect(wrapper.vm.selectedFileName).toBe('contract.pdf');
  });

  it('starts on whole-document mode for a node never configured', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.formData.split_mode).toBe('document');
  });
});

describe('warning about chunk settings the backend would clamp', () => {
  it('says nothing about a sensible pair', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.chunk_size = 1000;
    wrapper.vm.formData.chunk_overlap = 100;

    expect(wrapper.vm.chunkSizeError).toBeNull();
    expect(wrapper.vm.chunkOverlapError).toBeNull();
  });

  it('flags a chunk size below the supported minimum', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.chunk_size = 10;

    expect(wrapper.vm.chunkSizeError).toContain('50');
  });

  it('flags a chunk size above the supported maximum', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.chunk_size = 999999;

    expect(wrapper.vm.chunkSizeError).toContain('20000');
  });

  it('flags an overlap that is not smaller than the chunk', () => {
    const wrapper = mountPanel();
    wrapper.vm.formData.chunk_size = 500;
    wrapper.vm.formData.chunk_overlap = 500;

    expect(wrapper.vm.chunkOverlapError).toContain('smaller than the chunk size');
  });
});

describe('reading the result back', () => {
  it('surfaces the document statistics the node reported', () => {
    const wrapper = mountPanel({
      responseData: {
        text_stats: {
          segments: 12, characters: 4800, words: 810, pages: 3, longest_segment: 900,
        },
        file_type: 'pdf',
        file_name: 'contract.pdf',
        split_mode: 'page',
      },
    });

    expect(wrapper.vm.textStats.segments).toBe(12);
    expect(wrapper.vm.loadedSummary).toContain('contract.pdf');
    expect(wrapper.vm.loadedSummary).toContain('PDF');
    expect(wrapper.vm.loadedSummary).toContain('split by page');
  });

  it('has nothing to show before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.textStats).toBeNull();
    expect(wrapper.vm.loadedSummary).toBe('');
    expect(wrapper.vm.textPreview).toBeNull();
  });
});

describe('reading the loaded document', () => {
  it('offers the extracted text once something has been loaded', () => {
    const wrapper = mountPanel({
      responseData: {
        text_preview: { text: 'Section 1. Purpose', characters: 18, truncated: false },
      },
    });

    expect(wrapper.vm.textPreview.text).toBe('Section 1. Purpose');
    expect(wrapper.vm.extractCaption).toBe('The whole document, 18 characters.');
    // Rendered, not just computed — this slot held only the "select a file"
    // prompt before, and stayed empty once a file had been loaded.
    expect(wrapper.find('pre').text()).toBe('Section 1. Purpose');
    expect(wrapper.text()).toContain('Extracted text');
    expect(wrapper.text()).not.toContain('click Load Text');
  });

  it('keeps the prompt in that slot until something is loaded', () => {
    const wrapper = mountPanel();

    expect(wrapper.find('pre').exists()).toBe(false);
    expect(wrapper.text()).toContain('click Load Text');
  });

  it('says how much of a long document is shown', () => {
    const wrapper = mountPanel({
      responseData: {
        text_preview: { text: 'x'.repeat(4000), characters: 12431, truncated: true },
      },
    });

    // Built with toLocaleString rather than hard-coded commas: the thousands
    // separator follows the viewer's locale, and the runner's is not en-US.
    expect(wrapper.vm.extractCaption).toContain(
      `first ${(4000).toLocaleString()} of ${(12431).toLocaleString()} characters`,
    );
    expect(wrapper.vm.extractCaption).toContain('next node receives');
  });

  it('offers nothing to read for a node saved before the panel had a reader', () => {
    const wrapper = mountPanel({
      responseData: {
        text_stats: {
          segments: 3, characters: 90, words: 15, pages: 1,
        },
      },
    });

    expect(wrapper.vm.textPreview).toBeNull();
  });

  it('treats an empty excerpt as nothing to read', () => {
    const wrapper = mountPanel({
      responseData: { text_preview: { text: '', characters: 0, truncated: false } },
    });

    expect(wrapper.vm.textPreview).toBeNull();
    expect(wrapper.vm.extractCaption).toBe('');
  });
});

describe('clearing the panel', () => {
  it('drops the file and puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        file_id: 12, split_mode: 'chunk', chunk_size: 4000, strip_whitespace: false,
      },
      documents: [doc({ id: 12, file: 'contract.pdf' })],
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.formData.file_id).toBeNull();
    expect(wrapper.vm.formData.split_mode).toBe('document');
    expect(wrapper.vm.formData.chunk_size).toBe(1000);
    expect(wrapper.vm.formData.strip_whitespace).toBe(true);
    expect(wrapper.vm.selectedFileName).toBe('');
  });
});

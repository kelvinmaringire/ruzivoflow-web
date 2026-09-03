import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import SaveDocument from 'src/components/Editor/TextAI/SaveDocument.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Save Document panel.
 *
 * The one piece of real logic here is the file name. The extension comes from
 * the format, not from what was typed, so choosing PDF after typing
 * "contract.docx" has to produce contract.pdf rather than contract.docx.pdf —
 * and the panel shows that name before anything is written, so it has to agree
 * with what the backend will actually do.
 *
 * After that: the page-break setting travels with the heading column, because
 * without headings there are no sections for a break to sit between.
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
}));

const NODE_ITEM_ID = 144;
const WORKFLOW_ID = 1;

function mountPanel({
  formData = {},
  responseData = null,
  connected = true,
  columns = ['source', 'text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'save1',
      workflow: WORKFLOW_ID,
      name: 'Save Document',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'loader1',
      workflow: WORKFLOW_ID,
      name: 'Text Loader',
      response_data: {
        stats: { rows: 3, columns: columns.length, column_names: columns },
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'loader1', targetId: 'save1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(SaveDocument, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('needing something upstream', () => {
  it('says so when nothing is connected', () => {
    const wrapper = mountPanel({ connected: false });

    expect(wrapper.vm.hasUpstreamData).toBe(false);
    expect(wrapper.vm.canApply).toBe(false);
    expect(wrapper.text()).toContain('Connect this node');
  });

  it('is ready as soon as there is text upstream', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.hasUpstreamData).toBe(true);
    expect(wrapper.vm.canApply).toBe(true);
  });

  it('starts on plain text', () => {
    expect(mountPanel().vm.format).toBe('txt');
  });
});

describe('the file name shown before anything is written', () => {
  it('falls back to a name rather than showing a bare extension', () => {
    expect(mountPanel().vm.previewFileName).toBe('document.txt');
  });

  it('follows the chosen format', () => {
    const wrapper = mountPanel();
    wrapper.vm.fileName = 'handbook';

    expect(wrapper.vm.previewFileName).toBe('handbook.txt');
    wrapper.vm.format = 'pdf';
    expect(wrapper.vm.previewFileName).toBe('handbook.pdf');
    wrapper.vm.format = 'docx';
    expect(wrapper.vm.previewFileName).toBe('handbook.docx');
  });

  it('replaces a typed extension instead of appending to it', () => {
    const wrapper = mountPanel();
    wrapper.vm.fileName = 'contract.docx';
    wrapper.vm.format = 'pdf';

    expect(wrapper.vm.previewFileName).toBe('contract.pdf');
  });

  it('replaces a typed extension whatever its case', () => {
    const wrapper = mountPanel();
    wrapper.vm.fileName = 'contract.PDF';

    expect(wrapper.vm.previewFileName).toBe('contract.txt');
  });

  it('drops characters a file name cannot hold', () => {
    const wrapper = mountPanel();
    wrapper.vm.fileName = 'quarter/report:2024?';

    expect(wrapper.vm.previewFileName).toBe('quarterreport2024.txt');
  });

  it('falls back when nothing usable is left', () => {
    const wrapper = mountPanel();
    wrapper.vm.fileName = '///';

    expect(wrapper.vm.previewFileName).toBe('document.txt');
  });
});

describe('the payload sent on save', () => {
  it('always carries the format', () => {
    const wrapper = mountPanel();
    wrapper.vm.format = 'docx';

    expect(wrapper.vm.buildFormPayload()).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      format: 'docx',
    });
  });

  it('leaves out the settings that were never filled in', () => {
    const payload = mountPanel().vm.buildFormPayload();

    expect(payload.file_name).toBeUndefined();
    expect(payload.title).toBeUndefined();
    expect(payload.text_column).toBeUndefined();
    expect(payload.heading_column).toBeUndefined();
  });

  it('trims what was typed', () => {
    const wrapper = mountPanel();
    wrapper.vm.fileName = '  handbook  ';
    wrapper.vm.title = '  Service Handbook  ';

    const payload = wrapper.vm.buildFormPayload();
    expect(payload.file_name).toBe('handbook');
    expect(payload.title).toBe('Service Handbook');
  });

  it('sends the page-break setting only alongside a heading column', () => {
    /** Without headings there are no sections for a break to sit between. */
    const wrapper = mountPanel();
    wrapper.vm.pageBreakBetweenSections = true;

    expect(wrapper.vm.buildFormPayload().page_break_between_sections).toBeUndefined();

    wrapper.vm.headingColumn = 'source';
    expect(wrapper.vm.buildFormPayload()).toMatchObject({
      heading_column: 'source',
      page_break_between_sections: true,
    });
  });
});

describe('reopening a configured node', () => {
  it('restores every setting', () => {
    const wrapper = mountPanel({
      formData: {
        format: 'pdf',
        file_name: 'handbook',
        text_column: 'text',
        title: 'Service Handbook',
        heading_column: 'source',
        page_break_between_sections: true,
      },
    });

    expect(wrapper.vm.format).toBe('pdf');
    expect(wrapper.vm.fileName).toBe('handbook');
    expect(wrapper.vm.textColumn).toBe('text');
    expect(wrapper.vm.title).toBe('Service Handbook');
    expect(wrapper.vm.headingColumn).toBe('source');
    expect(wrapper.vm.pageBreakBetweenSections).toBe(true);
  });
});

describe('reading the result', () => {
  const responseData = {
    file_name: 'handbook.pdf',
    file_url: '/media/documents/handbook.pdf',
    document_stats: {
      format: 'pdf',
      bytes: 2314,
      pages: 2,
      rows: 4,
      rows_written: 3,
      rows_skipped: 1,
      paragraphs: 4,
      sections: 2,
    },
  };

  it('shows what was written', () => {
    const wrapper = mountPanel({ responseData });

    expect(wrapper.vm.savedFileName).toBe('handbook.pdf');
    expect(wrapper.text()).toContain('handbook.pdf');
    expect(wrapper.text()).toContain('Saved');
  });

  it('offers the file for download', () => {
    const wrapper = mountPanel({ responseData });

    expect(wrapper.vm.fileUrl).toBe('/media/documents/handbook.pdf');
  });

  it('says when rows were left out rather than losing them silently', () => {
    const wrapper = mountPanel({ responseData });

    expect(wrapper.text()).toContain('1 row was');
    expect(wrapper.text()).toContain('empty and left out');
  });

  it('says nothing about skipped rows when none were', () => {
    const wrapper = mountPanel({
      responseData: {
        ...responseData,
        document_stats: { ...responseData.document_stats, rows_skipped: 0 },
      },
    });

    expect(wrapper.text()).not.toContain('empty and left out');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.documentStats).toBeNull();
    expect(wrapper.vm.fileUrl).toBeNull();
  });

  it('reads file sizes the way a person does', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.formatBytes(512)).toBe('512 B');
    expect(wrapper.vm.formatBytes(2314)).toBe('2.3 KB');
    expect(wrapper.vm.formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('shows a dash rather than nothing for a missing size', () => {
    expect(mountPanel().vm.formatBytes(undefined)).toBe('—');
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        format: 'docx',
        file_name: 'handbook',
        text_column: 'text',
        title: 'Service Handbook',
        heading_column: 'source',
        page_break_between_sections: true,
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.format).toBe('txt');
    expect(wrapper.vm.fileName).toBe('');
    expect(wrapper.vm.textColumn).toBeNull();
    expect(wrapper.vm.title).toBe('');
    expect(wrapper.vm.headingColumn).toBeNull();
    expect(wrapper.vm.pageBreakBetweenSections).toBe(false);
  });
});

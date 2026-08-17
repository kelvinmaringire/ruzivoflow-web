import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import Report from 'src/components/Editor/MiscellaneousData/Report.vue';
import { useEditorStore } from 'src/stores/editor-store';
import { useFooterStore } from 'src/stores/footer-store';

/**
 * The Report panel's document preview — a miniature of the letterhead the PDF
 * and Word renderers draw (node_editor/utils/reporting/branding.py).
 *
 * Two things make it worth pinning. The contact details have to come from the
 * footer store, because that is the same Wagtail record the backend reads and
 * the whole point is that the preview and the delivered file cannot disagree.
 * And the cover facts have to come from response_data rather than the form,
 * because the form is what the user is editing right now while the document
 * on disk is whatever was last rendered.
 */

const notify = vi.hoisted(() => vi.fn());

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify, screen: { lt: {} } }),
  useMeta: () => {},
}));

const NODE_ITEM_ID = 7;

function reportResponse(overrides = {}) {
  return {
    file_id: 3,
    file_url: '/media/documents/q1.pdf',
    file_name: 'q1_review',
    format: 'pdf',
    size_bytes: 48210,
    report: {
      title: 'Q1 Revenue Report',
      subtitle: 'Regional performance',
      author: 'Analytics Team',
      workflow_name: 'Sales pipeline',
      generated_at: '2026-08-13T09:30:00+00:00',
      node_count: 4,
      chart_count: 1,
      table_count: 2,
      metric_count: 0,
      narrative_by: 'gemini',
      sections: ['cover'],
      ...overrides,
    },
    executive_summary: 'East leads revenue.',
    findings: [],
  };
}

function mountPanel({ responseData = reportResponse(), formData = {} } = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'report1',
      workflow: 1,
      original_id: 'report',
      original_name: 'Report',
      formData,
      response_data: responseData,
    },
  ];
  store.connections = [];
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});
  store.fetchNodeItem = vi.fn().mockResolvedValue({});

  const wrapper = mount(Report, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
  return { wrapper, store };
}

beforeEach(() => {
  setActivePinia(createPinia());
  notify.mockClear();
});

describe('the document preview', () => {
  it('is absent until a report has been generated', () => {
    const { wrapper } = mountPanel({ responseData: null });

    expect(wrapper.find('.report-sheet').exists()).toBe(false);
  });

  it('shows the mark, the contact block and the brand rule', () => {
    const { wrapper } = mountPanel();

    const sheet = wrapper.find('.report-sheet');
    expect(sheet.exists()).toBe(true);
    expect(sheet.find('.report-sheet__logo').attributes('src')).toBeTruthy();
    expect(sheet.find('.report-sheet__rule').exists()).toBe(true);
  });

  it('takes its contact details from the footer record, not from a copy', () => {
    const footer = useFooterStore();
    footer.footer = {
      contact: {
        email: 'hello@example.com',
        phone: '011 000 0000',
        address: 'Somewhere Else',
      },
    };

    const { wrapper } = mountPanel();
    const contact = wrapper.find('.report-sheet__contact').text();

    expect(contact).toContain('hello@example.com');
    expect(contact).toContain('011 000 0000');
    expect(contact).toContain('Somewhere Else');
  });

  it('falls back to the built-in contact details when the CMS is unreachable', () => {
    const { wrapper } = mountPanel();
    const contact = wrapper.find('.report-sheet__contact').text();

    expect(contact).toContain('ruzivoflow@gmail.com');
    expect(contact).toContain('ruzivoflow.com');
  });

  it('shows the website without its scheme, as the document does', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.find('.report-sheet__contact').text()).not.toContain('https://');
  });

  it('reproduces the cover: title, subtitle and the meta lines', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.find('.report-sheet__title').text()).toBe('Q1 Revenue Report');
    expect(wrapper.find('.report-sheet__subtitle').text()).toBe('Regional performance');

    const meta = wrapper.find('.report-sheet__meta').text();
    expect(meta).toContain('Sales pipeline');
    expect(meta).toContain('Analytics Team');
    expect(meta).toContain('2026');
  });

  it('describes the generated document, not the form being edited', () => {
    /**
     * Someone retitles the node and does not press Generate. The file on disk
     * still carries the old cover, so the preview has to as well — otherwise
     * it claims a document that does not exist.
     */
    const { wrapper } = mountPanel({
      formData: { title: 'Renamed but not regenerated', subtitle: 'New subtitle' },
    });

    expect(wrapper.find('.report-sheet__title').text()).toBe('Q1 Revenue Report');
    expect(wrapper.find('.report-sheet__subtitle').text()).toBe('Regional performance');
  });

  it('omits the lines the document would omit', () => {
    const { wrapper } = mountPanel({
      responseData: reportResponse({ subtitle: '', author: '' }),
    });

    expect(wrapper.find('.report-sheet__subtitle').exists()).toBe(false);
    expect(wrapper.find('.report-sheet__meta').text()).not.toContain('Prepared by');
  });
});

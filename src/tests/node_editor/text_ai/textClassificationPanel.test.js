import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import TextClassification from 'src/components/Editor/TextAI/TextClassification.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Text Classification panel.
 *
 * The label editor is the substance here, and its validation mirrors
 * resolve_labels in the backend on purpose: a labels list that looks complete
 * but has no keywords runs fine and classifies the whole table as
 * "unclassified", so the panel has to refuse it before the run rather than
 * after.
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

const NODE_ITEM_ID = 99;
const WORKFLOW_ID = 1;

function mountPanel({
  formData = {}, responseData = null, connected = true, columns = ['text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'classify1',
      workflow: WORKFLOW_ID,
      name: 'Text Classification',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'cleaner1',
      workflow: WORKFLOW_ID,
      name: 'Text Cleaner',
      response_data: {
        stats: { rows: 9, columns: columns.length, column_names: columns },
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'cleaner1', targetId: 'classify1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(TextClassification, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
}

/** Fills the two starter labels in, so the panel is in a runnable state. */
function withKeywordLabels(wrapper) {
  wrapper.vm.labels[0].name = 'Payment';
  wrapper.vm.labels[0].keywords = ['payment', 'card'];
  wrapper.vm.labels[1].name = 'Account';
  wrapper.vm.labels[1].keywords = ['log in', 'password'];
  return wrapper;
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

  it('is ready once labels are filled in and upstream has run', () => {
    const wrapper = withKeywordLabels(mountPanel());

    expect(wrapper.vm.labelError).toBeNull();
    expect(wrapper.vm.canApply).toBe(true);
  });
});

describe('the label editor', () => {
  it('starts with two empty labels, the minimum a classifier needs', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.labels).toHaveLength(2);
  });

  it('adds and removes labels', () => {
    const wrapper = mountPanel();

    wrapper.vm.addLabel();
    expect(wrapper.vm.labels).toHaveLength(3);

    wrapper.vm.removeLabel(2);
    expect(wrapper.vm.labels).toHaveLength(2);
  });

  it('refuses to drop below two labels', () => {
    const wrapper = mountPanel();

    wrapper.vm.removeLabel(0);

    expect(wrapper.vm.labels).toHaveLength(2);
  });
});

describe('refusing a configuration that would label nothing', () => {
  it('flags labels with no name', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.labelError).toContain('at least two named labels');
    expect(wrapper.vm.canApply).toBe(false);
  });

  it('flags a named label with no keywords', () => {
    const wrapper = mountPanel();
    wrapper.vm.labels[0].name = 'Payment';
    wrapper.vm.labels[0].keywords = ['card'];
    wrapper.vm.labels[1].name = 'Account';

    expect(wrapper.vm.labelError).toContain('no keywords');
    expect(wrapper.vm.labelError).toContain('Account');
  });

  it('flags duplicate label names', () => {
    const wrapper = withKeywordLabels(mountPanel());
    wrapper.vm.labels[1].name = 'Payment';

    expect(wrapper.vm.labelError).toContain('Duplicate');
  });

  it('flags binary with more than two labels', () => {
    const wrapper = withKeywordLabels(mountPanel());
    wrapper.vm.classificationType = 'binary';
    wrapper.vm.addLabel();
    wrapper.vm.labels[2].name = 'Delivery';
    wrapper.vm.labels[2].keywords = ['parcel'];

    expect(wrapper.vm.labelError).toContain('exactly two');
  });

  it('flags too few examples when the examples method is chosen', () => {
    const wrapper = mountPanel();
    wrapper.vm.method = 'examples';
    wrapper.vm.labels[0].name = 'Payment';
    wrapper.vm.labels[0].examples = ['my payment failed'];
    wrapper.vm.labels[1].name = 'Account';
    wrapper.vm.labels[1].examples = ['cannot log in', 'reset password'];

    expect(wrapper.vm.labelError).toContain('Payment');
    expect(wrapper.vm.canApply).toBe(false);
  });

  it('accepts the examples method once every label has enough', () => {
    const wrapper = mountPanel();
    wrapper.vm.method = 'examples';
    wrapper.vm.labels[0].name = 'Payment';
    wrapper.vm.labels[0].examples = ['my payment failed', 'card declined'];
    wrapper.vm.labels[1].name = 'Account';
    wrapper.vm.labels[1].examples = ['cannot log in', 'reset password'];

    expect(wrapper.vm.labelError).toBeNull();
  });

  it('refuses to run without an output column name', () => {
    const wrapper = withKeywordLabels(mountPanel());
    wrapper.vm.outputColumn = '';

    expect(wrapper.vm.canApply).toBe(false);
  });
});

describe('the payload sent on classify', () => {
  it('carries the method, type and labels', () => {
    const wrapper = withKeywordLabels(mountPanel());

    const payload = wrapper.vm.buildFormPayload();

    expect(payload).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      method: 'keywords',
      classification_type: 'multiclass',
      output_column: 'label',
    });
    expect(payload.labels).toEqual([
      { name: 'Payment', keywords: ['payment', 'card'] },
      { name: 'Account', keywords: ['log in', 'password'] },
    ]);
  });

  it('sends only the field the chosen method reads', () => {
    const wrapper = withKeywordLabels(mountPanel());
    wrapper.vm.labels[0].examples = ['abandoned example'];

    expect(wrapper.vm.buildFormPayload().labels[0].examples).toBeUndefined();

    wrapper.vm.method = 'examples';
    expect(wrapper.vm.buildFormPayload().labels[0].keywords).toBeUndefined();
    expect(wrapper.vm.buildFormPayload().labels[0].examples).toEqual(['abandoned example']);
  });

  it('drops labels that were never named', () => {
    const wrapper = withKeywordLabels(mountPanel());
    wrapper.vm.addLabel();

    expect(wrapper.vm.buildFormPayload().labels).toHaveLength(2);
  });

  it('carries the threshold only for multilabel, and the fallback otherwise', () => {
    const wrapper = withKeywordLabels(mountPanel());

    expect(wrapper.vm.buildFormPayload().fallback_label).toBe('unclassified');
    expect(wrapper.vm.buildFormPayload().multilabel_threshold).toBeUndefined();

    wrapper.vm.classificationType = 'multilabel';
    expect(wrapper.vm.buildFormPayload().multilabel_threshold).toBe(0.5);
    expect(wrapper.vm.buildFormPayload().fallback_label).toBeUndefined();
  });

  it('sends the column only when one was chosen', () => {
    const wrapper = withKeywordLabels(mountPanel({ columns: ['text', 'body'] }));

    expect(wrapper.vm.buildFormPayload().text_column).toBeUndefined();

    wrapper.vm.textColumn = 'body';
    expect(wrapper.vm.buildFormPayload().text_column).toBe('body');
  });
});

describe('reopening a configured node', () => {
  it('restores the labels and settings', () => {
    const wrapper = mountPanel({
      formData: {
        method: 'examples',
        classification_type: 'multilabel',
        labels: [
          { name: 'Payment', examples: ['a', 'b'] },
          { name: 'Refund', examples: ['c', 'd'] },
        ],
        output_column: 'category',
        multilabel_threshold: 0.3,
        min_confidence: 0.2,
      },
    });

    expect(wrapper.vm.method).toBe('examples');
    expect(wrapper.vm.classificationType).toBe('multilabel');
    expect(wrapper.vm.labels).toHaveLength(2);
    expect(wrapper.vm.labels[0].examples).toEqual(['a', 'b']);
    expect(wrapper.vm.outputColumn).toBe('category');
    expect(wrapper.vm.multilabelThreshold).toBe(0.3);
    expect(wrapper.vm.minConfidence).toBe(0.2);
  });
});

describe('reading the result', () => {
  it('shows the per-label counts', () => {
    const wrapper = mountPanel({
      responseData: {
        classification_stats: {
          rows: 9,
          unclassified: 1,
          fallback_label: 'unclassified',
          label_counts: { Payment: 2, Account: 2, unclassified: 1 },
          labels: ['Payment', 'Account'],
        },
      },
    });

    expect(wrapper.vm.classificationStats.label_counts.Payment).toBe(2);
    expect(wrapper.text()).toContain('Per label');
  });

  it('shows which keywords fired on the example row', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: {
          column: 'text',
          text: 'My payment failed',
          label: 'Payment',
          confidence: 0.2,
          matched_keywords: ['payment'],
        },
      },
    });

    expect(wrapper.vm.sampleLabelText).toBe('Payment');
    expect(wrapper.text()).toContain('matched');
  });

  it('reads a multilabel example as a list of labels', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: {
          column: 'text',
          text: 'x',
          label: ['Payment', 'Refund'],
          confidence: 0.4,
          matched_keywords: [],
        },
      },
    });

    expect(wrapper.vm.sampleLabelText).toBe('Payment, Refund');
  });

  it('says so when a multilabel row got no labels at all', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: {
          column: 'text', text: 'x', label: [], confidence: 0, matched_keywords: [],
        },
      },
    });

    expect(wrapper.vm.sampleLabelText).toBe('no labels');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.classificationStats).toBeNull();
    expect(wrapper.vm.sample).toBeNull();
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        method: 'examples',
        classification_type: 'multilabel',
        labels: [
          { name: 'A', examples: ['a', 'b'] },
          { name: 'B', examples: ['c', 'd'] },
        ],
        output_column: 'category',
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.method).toBe('keywords');
    expect(wrapper.vm.classificationType).toBe('multiclass');
    expect(wrapper.vm.outputColumn).toBe('label');
    expect(wrapper.vm.labels).toHaveLength(2);
    expect(wrapper.vm.labels[0].name).toBe('');
  });
});
